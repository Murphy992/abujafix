
"use client";

import { useEffect, useState, type FormEvent } from "react";
import { supabase } from "../../supabase";

type Technician = {
  id: string;
  full_name: string;
  phone: string;
  email: string | null;
  service_category: string;
  location: string;
  experience_years: number;
  description: string | null;
  status: string;
};

type Job = {
  id: string;
  customer_name: string;
  phone: string;
  service_category: string;
  location: string;
  description: string | null;
  status: string;
  assigned_technician_id: string | null;
  created_at: string;
};

type BankDetails = {
  bank_name: string;
  account_name: string;
  account_number: string;
};

type Withdrawal = {
  id: string;
  technician_id: string;
  technician_name: string;
  technician_phone: string;
  amount: number;
  currency: string;
  withdrawal_method: string;
  destination: string;
  network: string | null;
  status: string;
  admin_note: string | null;
  transaction_reference: string | null;
  created_at: string;
  processed_at: string | null;
};

export default function AdminPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loggedIn, setLoggedIn] = useState(false);
  const [checking, setChecking] = useState(true);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const [technicians, setTechnicians] = useState<Technician[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [withdrawals, setWithdrawals] = useState<Withdrawal[]>([]);

  const [withdrawalActionId, setWithdrawalActionId] = useState("");

  const [transferReferences, setTransferReferences] = useState<
    Record<string, string>
  >({});

  const [rejectionNotes, setRejectionNotes] = useState<
    Record<string, string>
  >({});

  const [revealedWithdrawalIds, setRevealedWithdrawalIds] = useState<
    Set<string>
  >(new Set());

  const [revealedBankDetails, setRevealedBankDetails] = useState<
    Record<string, BankDetails>
  >({});

  async function loadTechnicians() {
    const { data, error } = await supabase
      .from("technicians")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      setMessage(error.message);
      return;
    }

    setTechnicians(data ?? []);
  }

  async function loadJobs() {
    const { data, error } = await supabase
      .from("jobs")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      setMessage(error.message);
      return;
    }

    setJobs(data ?? []);
  }

  async function loadWithdrawals() {
    const { data, error } = await supabase.rpc(
      "get_admin_withdrawal_requests"
    );

    if (error) {
      setMessage(`Could not load withdrawals: ${error.message}`);
      return;
    }

    setWithdrawals((data ?? []) as Withdrawal[]);

    // Clear revealed bank details whenever the list is refreshed.
    setRevealedWithdrawalIds(new Set());
    setRevealedBankDetails({});
  }

  async function loadDashboard() {
    await Promise.all([
      loadTechnicians(),
      loadJobs(),
      loadWithdrawals(),
    ]);
  }

  async function verifyAdmin() {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setLoggedIn(false);
      setChecking(false);
      return;
    }

    const { data, error } = await supabase.rpc(
      "is_abujafix_admin"
    );

    if (error || data !== true) {
      setLoggedIn(false);
      setMessage(
        error
          ? `Administrator verification failed: ${error.message}`
          : "This account is not authorised as an AbujaFix administrator."
      );
      setChecking(false);
      return;
    }

    setLoggedIn(true);
    await loadDashboard();
    setChecking(false);
  }

  useEffect(() => {
    verifyAdmin();
  }, []);

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setMessage("");

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      setMessage(error.message);
      setLoading(false);
      return;
    }

    await verifyAdmin();
    setLoading(false);
  }

  async function updateTechnicianStatus(
    id: string,
    status: string
  ) {
    setMessage("");

    const { error } = await supabase
      .from("technicians")
      .update({ status })
      .eq("id", id);

    if (error) {
      setMessage(error.message);
      return;
    }

    setMessage("Technician application updated successfully.");
    await loadTechnicians();
  }

  async function updateJobStatus(id: string, status: string) {
    setMessage("");

    const { error } = await supabase
      .from("jobs")
      .update({ status })
      .eq("id", id);

    if (error) {
      setMessage(error.message);
      return;
    }

    setMessage("Customer job status updated successfully.");
    await loadJobs();
  }

  async function assignTechnician(
    jobId: string,
    technicianId: string
  ) {
    setMessage("");

    const { error } = await supabase
      .from("jobs")
      .update({
        assigned_technician_id: technicianId || null,
        status: technicianId ? "assigned" : "pending",
      })
      .eq("id", jobId);

    if (error) {
      setMessage(error.message);
      return;
    }

    setMessage("Technician assignment saved successfully.");
    await loadJobs();
  }

  async function toggleWithdrawalDetails(withdrawalId: string) {
    const isRevealed = revealedWithdrawalIds.has(withdrawalId);

    if (isRevealed) {
      setRevealedWithdrawalIds((previous) => {
        const next = new Set(previous);
        next.delete(withdrawalId);
        return next;
      });

      setRevealedBankDetails((previous) => {
        const next = { ...previous };
        delete next[withdrawalId];
        return next;
      });

      return;
    }

    setMessage("");

    const { data, error } = await supabase.rpc(
      "get_admin_withdrawal_destination",
      { p_withdrawal_id: withdrawalId }
    );

    if (error) {
      setMessage(
        `Could not retrieve bank details: ${error.message}`
      );
      return;
    }

    const details = Array.isArray(data) ? data[0] : data;

    if (
      !details ||
      !details.bank_name ||
      !details.account_name ||
      !details.account_number
    ) {
      setMessage("Complete bank details were not returned.");
      return;
    }

    setRevealedBankDetails((previous) => ({
      ...previous,
      [withdrawalId]: details as BankDetails,
    }));

    setRevealedWithdrawalIds((previous) => {
      const next = new Set(previous);
      next.add(withdrawalId);
      return next;
    });
  }

  async function runWithdrawalAction(
    withdrawalId: string,
    action: "approve" | "reject" | "processing" | "paid"
  ) {
    // Require a rejection reason for every rejection action.
    if (action === "reject") {
      const note = rejectionNotes[withdrawalId]?.trim();

      if (!note) {
        setMessage("Enter a rejection reason before rejecting this withdrawal.");
        return;
      }

      if (note.length < 5) {
        setMessage("Please provide a more detailed rejection reason (at least 5 characters).");
        return;
      }
    }

    setWithdrawalActionId(withdrawalId);
    setMessage("");

    try {
      let result;

      if (action === "approve") {
        result = await supabase.rpc(
          "approve_technician_withdrawal",
          { p_withdrawal_id: withdrawalId }
        );
      } else if (action === "reject") {
        result = await supabase.rpc(
          "reject_technician_withdrawal",
          {
            p_withdrawal_id: withdrawalId,
            p_admin_note: rejectionNotes[withdrawalId].trim(),
          }
        );
      } else if (action === "processing") {
        result = await supabase.rpc(
          "start_technician_withdrawal_processing",
          { p_withdrawal_id: withdrawalId }
        );
      } else {
        const reference =
          transferReferences[withdrawalId]?.trim();

        if (!reference) {
          setMessage(
            "Enter the verified bank transfer reference before marking this withdrawal as paid."
          );
          return;
        }

        result = await supabase.rpc(
          "complete_technician_withdrawal",
          {
            p_withdrawal_id: withdrawalId,
            p_transaction_reference: reference,
          }
        );
      }

      if (result.error) {
        setMessage(result.error.message);
        return;
      }

      const successMessages = {
        approve: "Withdrawal approved successfully.",
        reject: "Withdrawal rejected. The reason was saved and reserved funds were released.",
        processing: "Withdrawal moved into processing.",
        paid: "Payment recorded successfully.",
      };

      setMessage(successMessages[action]);

      if (action === "reject") {
        setRejectionNotes((current) => {
          const next = { ...current };
          delete next[withdrawalId];
          return next;
        });
      }

      if (action === "paid") {
        setTransferReferences((current) => {
          const next = { ...current };
          delete next[withdrawalId];
          return next;
        });
      }

      await loadWithdrawals();
    } catch {
      setMessage("The withdrawal action could not be completed.");
    } finally {
      setWithdrawalActionId("");
    }
  }

  function maskDestination(destination: string) {
    if (!destination) return "Bank details on file";

    try {
      const parsed = JSON.parse(destination);

      const bankName =
        parsed.bank_name ?? parsed.bankName ?? "";

      const accountName =
        parsed.account_name ?? parsed.accountName ?? "";

      const accountNumber =
        parsed.account_number ??
        parsed.accountNumber ??
        parsed.account_no ??
        parsed.accountNo ??
        "";

      const digits = String(accountNumber).replace(/\D/g, "");

      const maskedNumber =
        digits.length >= 4
          ? `Account ending ${digits.slice(-4)}`
          : "Account number unavailable";

      return [
        bankName,
        accountName,
        maskedNumber,
      ]
        .filter(Boolean)
        .join(" • ") || "Bank details on file";
    } catch {
      return "Bank details on file";
    }
  }

  function formatAmount(amount: number, currency: string) {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency: currency || "NGN",
      maximumFractionDigits: 2,
    }).format(Number(amount));
  }

  async function handleLogout() {
    await supabase.auth.signOut();

    setLoggedIn(false);
    setTechnicians([]);
    setJobs([]);
    setWithdrawals([]);
    setRevealedWithdrawalIds(new Set());
    setRevealedBankDetails({});
    setTransferReferences({});
    setRejectionNotes({});
    setMessage("");
  }

  if (checking) {
    return (
      <main className="adminPage">
        Checking administrator access...
      </main>
    );
  }

  return (
    <main className="adminPage">
      <div className="adminCard">
        <a href="/" className="homeLink">
          ← AbujaFix Home
        </a>

        {!loggedIn ? (
          <>
            <h1>AbujaFix Admin Login</h1>
            <p>
              Sign in with your authorised administrator account.
            </p>

            <form onSubmit={handleLogin}>
              <label>Email address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Admin email"
              />

              <label>Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Admin password"
              />

              <button type="submit" disabled={loading}>
                {loading ? "Signing in..." : "Sign In"}
              </button>
            </form>
          </>
        ) : (
          <>
            <div className="dashboardHeader">
              <div>
                <h1>Admin Dashboard</h1>
                <p>Manage AbujaFix operations.</p>
              </div>

              <button className="logout" onClick={handleLogout}>
                Sign Out
              </button>
            </div>

            <h2>Technician Overview</h2>

            <div className="stats">
              <div>
                <strong>{technicians.length}</strong>
                <span>Total Applications</span>
              </div>

              <div>
                <strong>
                  {technicians.filter(
                    (t) => t.status === "pending"
                  ).length}
                </strong>
                <span>Pending</span>
              </div>

              <div>
                <strong>
                  {technicians.filter(
                    (t) => t.status === "approved"
                  ).length}
                </strong>
                <span>Approved</span>
              </div>
            </div>

            <h2>Technician Applications</h2>

            {technicians.length === 0 ? (
              <p>No technician applications yet.</p>
            ) : (
              technicians.map((tech) => (
                <div className="item" key={tech.id}>
                  <h3>{tech.full_name}</h3>
                  <p>
                    <strong>Phone:</strong> {tech.phone}
                  </p>
                  <p>
                    <strong>Email:</strong>{" "}
                    {tech.email ?? "Not provided"}
                  </p>
                  <p>
                    <strong>Service:</strong>{" "}
                    {tech.service_category}
                  </p>
                  <p>
                    <strong>Location:</strong> {tech.location}
                  </p>
                  <p>
                    <strong>Experience:</strong>{" "}
                    {tech.experience_years} years
                  </p>
                  <p>
                    <strong>Description:</strong>{" "}
                    {tech.description ?? "Not provided"}
                  </p>
                  <p>
                    <strong>Status:</strong> {tech.status}
                  </p>

                  {tech.status === "pending" && (
                    <div className="actions">
                      <button
                        onClick={() =>
                          updateTechnicianStatus(
                            tech.id,
                            "approved"
                          )
                        }
                      >
                        Approve
                      </button>

                      <button
                        className="reject"
                        onClick={() =>
                          updateTechnicianStatus(
                            tech.id,
                            "rejected"
                          )
                        }
                      >
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}

            <h2>Customer Jobs Overview</h2>

            <div className="stats jobStats">
              <div>
                <strong>{jobs.length}</strong>
                <span>Total Jobs</span>
              </div>

              <div>
                <strong>
                  {jobs.filter(
                    (j) => j.status === "pending"
                  ).length}
                </strong>
                <span>Pending</span>
              </div>

              <div>
                <strong>
                  {jobs.filter(
                    (j) => j.status === "assigned"
                  ).length}
                </strong>
                <span>Assigned</span>
              </div>

              <div>
                <strong>
                  {jobs.filter(
                    (j) => j.status === "in_progress"
                  ).length}
                </strong>
                <span>In Progress</span>
              </div>

              <div>
                <strong>
                  {jobs.filter(
                    (j) => j.status === "completed"
                  ).length}
                </strong>
                <span>Completed</span>
              </div>

              <div>
                <strong>
                  {jobs.filter(
                    (j) => j.status === "cancelled"
                  ).length}
                </strong>
                <span>Cancelled</span>
              </div>
            </div>

            <h2>Customer Job Requests</h2>

            {jobs.length === 0 ? (
              <p>No customer job requests yet.</p>
            ) : (
              jobs.map((job) => (
                <div className="item" key={job.id}>
                  <h3>{job.customer_name}</h3>
                  <p>
                    <strong>Phone:</strong> {job.phone}
                  </p>
                  <p>
                    <strong>Service:</strong>{" "}
                    {job.service_category}
                  </p>
                  <p>
                    <strong>Location:</strong> {job.location}
                  </p>
                  <p>
                    <strong>Problem:</strong>{" "}
                    {job.description || "Not provided"}
                  </p>
                  <p>
                    <strong>Status:</strong>{" "}
                    {job.status.replace("_", " ")}
                  </p>

                  <label>Assign an approved technician</label>

                  <select
                    value={job.assigned_technician_id ?? ""}
                    onChange={(e) =>
                      assignTechnician(job.id, e.target.value)
                    }
                  >
                    <option value="">
                      No technician assigned
                    </option>

                    {technicians
                      .filter(
                        (tech) => tech.status === "approved"
                      )
                      .map((tech) => (
                        <option key={tech.id} value={tech.id}>
                          {tech.full_name} - {tech.service_category}
                        </option>
                      ))}
                  </select>

                  <p>
                    <strong>Submitted:</strong>{" "}
                    {new Date(job.created_at).toLocaleString()}
                  </p>

                  <label>Update job status</label>

                  <select
                    value={job.status}
                    onChange={(e) =>
                      updateJobStatus(job.id, e.target.value)
                    }
                  >
                    <option value="pending">Pending</option>
                    <option value="assigned">Assigned</option>
                    <option value="in_progress">In Progress</option>
                    <option value="completed">Completed</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>
              ))
            )}

            <h2>Technician Withdrawal Management</h2>

            <p>
              Review withdrawal requests and record bank transfers
              only after payment has been verified.
            </p>

            <div className="stats">
              <div>
                <strong>{withdrawals.length}</strong>
                <span>Total Requests</span>
              </div>

              <div>
                <strong>
                  {withdrawals.filter(
                    (w) => w.status === "pending"
                  ).length}
                </strong>
                <span>Pending</span>
              </div>

              <div>
                <strong>
                  {withdrawals.filter(
                    (w) => w.status === "paid"
                  ).length}
                </strong>
                <span>Paid</span>
              </div>
            </div>

            <div className="actions">
              <button
                type="button"
                className="refreshButton"
                onClick={loadWithdrawals}
              >
                Refresh Withdrawals
              </button>
            </div>

            {withdrawals.length === 0 ? (
              <p>No withdrawal requests found.</p>
            ) : (
              withdrawals.map((withdrawal) => {
                const isRevealed =
                  revealedWithdrawalIds.has(withdrawal.id);

                const bankDetails =
                  revealedBankDetails[withdrawal.id];

                const canReject =
                  withdrawal.status === "pending" ||
                  withdrawal.status === "approved";

                return (
                  <div
                    className="item withdrawalItem"
                    key={withdrawal.id}
                  >
                    <h3>{withdrawal.technician_name}</h3>

                    <p>
                      <strong>Phone:</strong>{" "}
                      {withdrawal.technician_phone}
                    </p>

                    <p>
                      <strong>Amount:</strong>{" "}
                      {formatAmount(
                        withdrawal.amount,
                        withdrawal.currency
                      )}
                    </p>

                    <p>
                      <strong>Method:</strong>{" "}
                      {withdrawal.withdrawal_method}
                    </p>

                    <p>
                      <strong>Destination:</strong>
                    </p>

                    <p>
                      {maskDestination(withdrawal.destination)}
                    </p>

                    {bankDetails && isRevealed && (
                      <div className="revealedBankDetails">
                        <p>
                          <strong>Bank:</strong>{" "}
                          {bankDetails.bank_name}
                        </p>

                        <p>
                          <strong>Account name:</strong>{" "}
                          {bankDetails.account_name}
                        </p>

                        <p>
                          <strong>Full account number:</strong>{" "}
                          {bankDetails.account_number}
                        </p>
                      </div>
                    )}

                    <button
                      type="button"
                      className="revealButton"
                      disabled={withdrawalActionId === withdrawal.id}
                      onClick={() =>
                        toggleWithdrawalDetails(withdrawal.id)
                      }
                    >
                      {isRevealed
                        ? "Hide account number"
                        : "Reveal account number"}
                    </button>

                    <p>
                      <strong>Status:</strong>{" "}
                      <span className="statusText">
                        {withdrawal.status.toUpperCase()}
                      </span>
                    </p>

                    <p>
                      <strong>Requested:</strong>{" "}
                      {new Date(
                        withdrawal.created_at
                      ).toLocaleString()}
                    </p>

                    {withdrawal.admin_note && (
                      <div className="adminNote">
                        <strong>Admin note:</strong>
                        <p>{withdrawal.admin_note}</p>
                      </div>
                    )}

                    {withdrawal.transaction_reference && (
                      <p>
                        <strong>Transfer reference:</strong>{" "}
                        {withdrawal.transaction_reference}
                      </p>
                    )}

                    {canReject && (
                      <div className="rejectionNoteBox">
                        <label>
                          Rejection reason
                          <span className="requiredText"> (required before rejecting)</span>
                        </label>

                        <textarea
                          value={rejectionNotes[withdrawal.id] ?? ""}
                          onChange={(e) =>
                            setRejectionNotes((current) => ({
                              ...current,
                              [withdrawal.id]: e.target.value,
                            }))
                          }
                          placeholder="Explain why this withdrawal is being rejected."
                          rows={3}
                        />
                      </div>
                    )}

                    {withdrawal.status === "pending" && (
                      <div className="actions">
                        <button
                          disabled={
                            withdrawalActionId === withdrawal.id
                          }
                          onClick={() =>
                            runWithdrawalAction(
                              withdrawal.id,
                              "approve"
                            )
                          }
                        >
                          Approve
                        </button>

                        <button
                          className="reject"
                          disabled={
                            withdrawalActionId === withdrawal.id
                          }
                          onClick={() =>
                            runWithdrawalAction(
                              withdrawal.id,
                              "reject"
                            )
                          }
                        >
                          Reject
                        </button>
                      </div>
                    )}

                    {withdrawal.status === "approved" && (
                      <div className="actions">
                        <button
                          disabled={
                            withdrawalActionId === withdrawal.id
                          }
                          onClick={() =>
                            runWithdrawalAction(
                              withdrawal.id,
                              "processing"
                            )
                          }
                        >
                          Start Processing
                        </button>

                        <button
                          className="reject"
                          disabled={
                            withdrawalActionId === withdrawal.id
                          }
                          onClick={() =>
                            runWithdrawalAction(
                              withdrawal.id,
                              "reject"
                            )
                          }
                        >
                          Reject
                        </button>
                      </div>
                    )}

                    {withdrawal.status === "processing" && (
                      <div className="paymentReference">
                        <label>
                          Verified bank transfer reference
                        </label>

                        <input
                          type="text"
                          value={
                            transferReferences[withdrawal.id] ?? ""
                          }
                          onChange={(e) =>
                            setTransferReferences((current) => ({
                              ...current,
                              [withdrawal.id]: e.target.value,
                            }))
                          }
                          placeholder="Enter bank transfer reference"
                        />

                        <button
                          disabled={
                            withdrawalActionId === withdrawal.id
                          }
                          onClick={() =>
                            runWithdrawalAction(
                              withdrawal.id,
                              "paid"
                            )
                          }
                        >
                          Record Payment as Paid
                        </button>
                      </div>
                    )}

                    {withdrawal.status === "paid" && (
                      <p className="paidText">
                        Payment recorded as paid.
                      </p>
                    )}

                    {withdrawal.status === "rejected" && (
                      <p className="rejectedText">
                        This withdrawal was rejected.
                      </p>
                    )}
                  </div>
                );
              })
            )}
          </>
        )}

        {message && <p className="message">{message}</p>}
      </div>

      <style jsx>{`
        .adminPage {
          min-height: 100vh;
          background: #f4f7fb;
          padding: 40px 16px;
          color: #12345a;
        }

        .adminCard {
          max-width: 900px;
          margin: auto;
          background: white;
          padding: 30px;
          border-radius: 16px;
          box-shadow: 0 5px 25px rgba(0, 0, 0, .06);
        }

        .homeLink {
          color: #1264c0;
          text-decoration: none;
          font-weight: bold;
        }

        h1 {
          margin-top: 25px;
          font-size: 28px;
        }

        h2 {
          margin-top: 32px;
        }

        label {
          display: block;
          margin-top: 18px;
          margin-bottom: 7px;
          font-weight: 600;
        }

        input, select, textarea {
          width: 100%;
          box-sizing: border-box;
          padding: 13px;
          border: 1px solid #d5deea;
          border-radius: 8px;
          font-size: 15px;
          background: white;
          color: #12345a;
        }

        textarea {
          resize: vertical;
          font-family: inherit;
          line-height: 1.5;
        }

        button {
          padding: 12px 18px;
          background: #1264c0;
          color: white;
          border: none;
          border-radius: 8px;
          cursor: pointer;
          font-weight: bold;
        }

        button:disabled {
          opacity: .6;
          cursor: not-allowed;
        }

        form button {
          width: 100%;
          margin-top: 24px;
        }

        .dashboardHeader {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 15px;
          flex-wrap: wrap;
        }

        .dashboardHeader h1 {
          margin-bottom: 5px;
        }

        .logout {
          background: #64748b;
        }

        .stats {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 12px;
          margin-top: 20px;
        }

        .stats div {
          background: #edf4fc;
          padding: 18px;
          border-radius: 10px;
        }

        .stats strong, .stats span {
          display: block;
        }

        .stats strong {
          font-size: 25px;
        }

        .stats span {
          font-size: 13px;
          margin-top: 5px;
        }

        .jobStats {
          grid-template-columns: repeat(3, 1fr);
        }

        .item {
          border: 1px solid #dce5ef;
          border-radius: 10px;
          padding: 18px;
          margin-top: 16px;
          overflow-wrap: anywhere;
        }

        .item h3 {
          margin-top: 0;
        }

        .item p {
          line-height: 1.5;
        }

        .actions {
          display: flex;
          gap: 10px;
          flex-wrap: wrap;
          margin-top: 15px;
        }

        .reject {
          background: #dc3545;
        }

        .message {
          margin-top: 20px;
          color: #1264c0;
        }

        .refreshButton {
          background: #475569;
        }

        .statusText {
          font-weight: bold;
        }

        .paymentReference {
          margin-top: 15px;
        }

        .paymentReference button {
          margin-top: 12px;
        }

        .paidText {
          color: #15803d;
          font-weight: bold;
        }

        .rejectedText {
          color: #dc3545;
          font-weight: bold;
        }

        .revealedBankDetails {
          background: #f1f5f9;
          border: 1px solid #cbd5e1;
          border-radius: 8px;
          padding: 10px 14px;
          margin: 12px 0;
        }

        .revealedBankDetails p {
          margin: 7px 0;
        }

        .revealButton {
          background: #475569;
          margin-top: 5px;
        }

        .rejectionNoteBox {
          margin-top: 18px;
          padding: 14px;
          background: #fff7f7;
          border: 1px solid #fecaca;
          border-radius: 8px;
        }

        .rejectionNoteBox label {
          margin-top: 0;
        }

        .requiredText {
          color: #dc3545;
          font-size: 12px;
          font-weight: normal;
        }

        .adminNote {
          background: #f1f5f9;
          border-left: 4px solid #64748b;
          padding: 10px 14px;
          margin: 12px 0;
          border-radius: 5px;
        }

        .adminNote p {
          margin-bottom: 0;
        }

        @media (max-width: 500px) {
          .adminCard {
            padding: 20px;
          }

          .stats, .jobStats {
            grid-template-columns: repeat(2, 1fr);
          }
        }
      `}</style>
    </main>
  );
}
