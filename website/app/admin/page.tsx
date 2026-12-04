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
  amount: number | string;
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

function WithdrawalTimeline({
  status,
  createdAt,
  processedAt,
  adminNote,
}: {
  status: string;
  createdAt: string;
  processedAt: string | null;
  adminNote: string | null;
}) {
  const currentStatus = (status || "pending").toLowerCase();

  const stages =
    currentStatus === "rejected"
      ? ["pending", "rejected"]
      : currentStatus === "failed"
        ? ["pending", "approved", "processing", "failed"]
        : ["pending", "approved", "processing", "paid"];

  const labels: Record<string, string> = {
    pending: "Request submitted",
    approved: "Administrator approved",
    processing: "Payment processing",
    paid: "Payment completed",
    rejected: "Request rejected",
    failed: "Payment failed",
  };

  const currentIndex = stages.indexOf(currentStatus);

  function stageDate(stage: string) {
    if (stage === "pending" && createdAt) {
      return new Date(createdAt).toLocaleString();
    }

    if (
      ["paid", "rejected", "failed"].includes(stage) &&
      stage === currentStatus &&
      processedAt
    ) {
      return new Date(processedAt).toLocaleString();
    }

    return "";
  }

  return (
    <div className="withdrawalTimeline">
      <h4>Withdrawal status timeline</h4>

      {stages.map((stage, index) => {
        const isDone = index <= currentIndex;
        const isCurrent = stage === currentStatus;

        return (
          <div className="timelineStep" key={stage}>
            <div
              className={`timelineMarker ${
                isDone ? "timelineDone" : ""
              }`}
            >
              {isDone ? "✓" : index + 1}
            </div>

            <div className="timelineContent">
              <strong>{labels[stage] ?? stage}</strong>

              {stageDate(stage) && (
                <p>{stageDate(stage)}</p>
              )}

              {isCurrent && (
                <span className="timelineCurrent">
                  CURRENT STATUS
                </span>
              )}

              {stage === "rejected" &&
                isCurrent &&
                adminNote && (
                  <div className="timelineRejection">
                    <strong>Reason:</strong>
                    <p>{adminNote}</p>
                  </div>
                )}
            </div>
          </div>
        );
      })}

      {!stages.includes(currentStatus) && (
        <p>
          Current status: <strong>{currentStatus.toUpperCase()}</strong>
        </p>
      )}
    </div>
  );
}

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
      setMessage(`Could not load technicians: ${error.message}`);
      return;
    }

    setTechnicians((data ?? []) as Technician[]);
  }

  async function loadJobs() {
    const { data, error } = await supabase
      .from("jobs")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      setMessage(`Could not load customer jobs: ${error.message}`);
      return;
    }

    setJobs((data ?? []) as Job[]);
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

    // Bank details are deliberately hidden again after every refresh.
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
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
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
    void verifyAdmin();
  }, []);

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setMessage("");

    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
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
      setMessage(`Could not retrieve bank details: ${error.message}`);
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
    if (action === "reject") {
      const note = rejectionNotes[withdrawalId]?.trim() ?? "";

      if (note.length < 5) {
        setMessage(
          "Enter a rejection reason of at least 5 characters before rejecting this withdrawal."
        );
        return;
      }
    }

    const reference = transferReferences[withdrawalId]?.trim() ?? "";

    if (action === "paid" && !reference) {
      setMessage(
        "Enter the verified bank transfer reference before marking this withdrawal as paid."
      );
      return;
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
        reject:
          "Withdrawal rejected. The reason was saved and reserved funds were released.",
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

  function formatAmount(amount: number | string, currency: string) {
    const numericAmount = Number(amount);

    if (!Number.isFinite(numericAmount)) return "Amount unavailable";

    try {
      return new Intl.NumberFormat("en-NG", {
        style: "currency",
        currency: currency || "NGN",
        maximumFractionDigits: 2,
      }).format(numericAmount);
    } catch {
      return `${currency || "NGN"} ${numericAmount.toLocaleString("en-NG")}`;
    }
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
                autoComplete="username"
              />

              <label>Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Admin password"
                autoComplete="current-password"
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
                    (t) => t.status.toLowerCase() === "pending"
                  ).length}
                </strong>
                <span>Pending</span>
              </div>

              <div>
                <strong>
                  {technicians.filter(
                    (t) => t.status.toLowerCase() === "approved"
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

                  {tech.status.toLowerCase() === "pending" && (
                    <div className="actions">
                      <button
                        onClick={() =>
                          updateTechnicianStatus(tech.id, "approved")
                        }
                      >
                        Approve
                      </button>

                      <button
                        className="reject"
                        onClick={() =>
                          updateTechnicianStatus(tech.id, "rejected")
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
                    (j) => j.status.toLowerCase() === "pending"
                  ).length}
                </strong>
                <span>Pending</span>
              </div>

              <div>
                <strong>
                  {jobs.filter(
                    (j) => j.status.toLowerCase() === "assigned"
                  ).length}
                </strong>
                <span>Assigned</span>
              </div>

              <div>
                <strong>
                  {jobs.filter(
                    (j) => j.status.toLowerCase() === "in_progress"
                  ).length}
                </strong>
                <span>In Progress</span>
              </div>

              <div>
                <strong>
                  {jobs.filter(
                    (j) => j.status.toLowerCase() === "completed"
                  ).length}
                </strong>
                <span>Completed</span>
              </div>

              <div>
                <strong>
                  {jobs.filter(
                    (j) => j.status.toLowerCase() === "cancelled"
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
                    {job.status.replaceAll("_", " ")}
                  </p>

                  <label>Assign an approved technician</label>

                  <select
                    value={job.assigned_technician_id ?? ""}
                    onChange={(e) =>
                      assignTechnician(job.id, e.target.value)
                    }
                  >
                    <option value="">No technician assigned</option>

                    {technicians
                      .filter(
                        (tech) =>
                          tech.status.toLowerCase() === "approved"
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
                    (w) => w.status.toLowerCase() === "pending"
                  ).length}
                </strong>
                <span>Pending</span>
              </div>

              <div>
                <strong>
                  {withdrawals.filter(
                    (w) => w.status.toLowerCase() === "paid"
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
                const status = withdrawal.status.toLowerCase();
                const isRevealed =
                  revealedWithdrawalIds.has(withdrawal.id);

                const bankDetails =
                  revealedBankDetails[withdrawal.id];

                const canReject =
                  status === "pending" || status === "approved";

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
                        {status.toUpperCase()}
                      </span>
                    </p>

                    <p>
                      <strong>Requested:</strong>{" "}
                      {new Date(
                        withdrawal.created_at
                      ).toLocaleString()}
                    </p>

                    <WithdrawalTimeline
                      status={withdrawal.status}
                      createdAt={withdrawal.created_at}
                      processedAt={withdrawal.processed_at}
                      adminNote={withdrawal.admin_note}
                    />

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
                          <span className="requiredText">
                            {" "}
                            (required before rejecting)
                          </span>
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

                    {status === "pending" && (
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
                          {withdrawalActionId === withdrawal.id
                            ? "Please wait..."
                            : "Approve"}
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

                    {status === "approved" && (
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

                    {status === "processing" && (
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

                    {status === "paid" && (
                      <p className="paidText">
                        Payment recorded as paid.
                      </p>
                    )}

                    {status === "rejected" && (
                      <p className="rejectedText">
                        This withdrawal was rejected.
                      </p>
                    )}

                    {status === "failed" && (
                      <p className="rejectedText">
                        This withdrawal payment failed.
                      </p>
                    )}
                  </div>
                );
              })
            )}
          </>
        )}

        {message && <p className="message" role="status">{message}</p>}
      </div>

      
<style jsx>{`
  .adminPage {
    min-height: 100vh;
    padding: 32px 18px 60px;
    background: #f3f6fb;
    color: #142b49;
  }

  .adminCard {
    max-width: 1180px;
    margin: 0 auto;
    padding: 34px;
    background: #ffffff;
    border: 1px solid #e5eaf1;
    border-radius: 22px;
    box-shadow: 0 12px 40px rgba(15, 35, 65, .07);
  }

  .homeLink {
    display: inline-flex;
    align-items: center;
    color: #e87520;
    font-weight: 800;
    text-decoration: none;
    margin-bottom: 16px;
  }

  .homeLink:hover {
    color: #bd5410;
  }

  h1 {
    margin: 10px 0;
    color: #102a4c;
    font-size: clamp(27px, 4vw, 36px);
    font-weight: 850;
    letter-spacing: -1px;
  }

  h2 {
    margin: 38px 0 16px;
    padding-bottom: 13px;
    border-bottom: 1px solid #e8edf4;
    color: #102a4c;
    font-size: 22px;
    font-weight: 800;
    letter-spacing: -.4px;
  }

  h3 {
    color: #102a4c;
    font-size: 19px;
    font-weight: 800;
  }

  p {
    color: #64748b;
    line-height: 1.65;
  }

  label {
    display: block;
    margin: 17px 0 8px;
    color: #344b67;
    font-size: 13px;
    font-weight: 750;
  }

  input, select, textarea {
    width: 100%;
    box-sizing: border-box;
    padding: 13px 14px;
    border: 1px solid #dce4ef;
    border-radius: 10px;
    outline: none;
    background: #fff;
    color: #142b49;
    font: inherit;
    font-size: 14px;
    transition: border-color .2s, box-shadow .2s;
  }

  input:focus, select:focus, textarea:focus {
    border-color: #e87520;
    box-shadow: 0 0 0 3px rgba(232, 117, 32, .12);
  }

  textarea {
    resize: vertical;
    font-family: inherit;
    line-height: 1.5;
  }

  button {
    min-height: 43px;
    padding: 11px 18px;
    border: 0;
    border-radius: 10px;
    background: #e87520;
    color: #fff;
    font-size: 13px;
    font-weight: 800;
    cursor: pointer;
    transition: transform .2s, background .2s, box-shadow .2s;
  }

  button:hover:not(:disabled) {
    background: #cf5f12;
    transform: translateY(-1px);
    box-shadow: 0 5px 14px rgba(232, 117, 32, .2);
  }

  button:disabled {
    opacity: .55;
    cursor: not-allowed;
  }

  form button {
    width: 100%;
    margin-top: 22px;
    min-height: 49px;
  }

  .dashboardHeader {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 18px;
    flex-wrap: wrap;
    padding: 26px;
    margin: 16px 0 30px;
    border-radius: 18px;
    background: linear-gradient(120deg, #102a4c, #1d426d);
    color: white;
  }

  .dashboardHeader h1 {
    margin: 0 0 7px;
    color: white;
  }

  .dashboardHeader p {
    margin: 0;
    color: #d5e2f2;
  }

  .logout {
    background: #fff;
    color: #102a4c;
  }

  .logout:hover:not(:disabled) {
    background: #eaf0f7;
    color: #102a4c;
  }

  .stats {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 15px;
    margin: 20px 0 25px;
  }

  .stats div {
    position: relative;
    overflow: hidden;
    padding: 23px 20px;
    border: 1px solid #e7edf5;
    border-radius: 15px;
    background: #fff;
    box-shadow: 0 4px 16px rgba(15, 35, 65, .035);
  }

  .stats div::after {
    position: absolute;
    top: 0;
    left: 0;
    width: 4px;
    height: 100%;
    background: #e87520;
    content: "";
  }

  .stats strong, .stats span {
    display: block;
  }

  .stats strong {
    color: #102a4c;
    font-size: 29px;
    font-weight: 850;
    letter-spacing: -.7px;
  }

  .stats span {
    margin-top: 6px;
    color: #64748b;
    font-size: 12px;
    font-weight: 700;
  }

  .jobStats {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .item {
    margin-top: 16px;
    padding: 22px;
    overflow-wrap: anywhere;
    border: 1px solid #e3eaf3;
    border-radius: 15px;
    background: #fff;
    box-shadow: 0 4px 14px rgba(15, 35, 65, .035);
  }

  .item h3 {
    margin: 0 0 14px;
  }

  .item p {
    margin: 9px 0;
    font-size: 14px;
  }

  .item p strong {
    color: #344b67;
  }

  .actions {
    display: flex;
    gap: 10px;
    flex-wrap: wrap;
    margin-top: 17px;
  }

  .reject {
    background: #dc4444;
  }

  .reject:hover:not(:disabled) {
    background: #b92e2e;
  }

  .message {
    position: sticky;
    bottom: 15px;
    z-index: 5;
    padding: 14px 17px;
    border: 1px solid #f4c48e;
    border-radius: 12px;
    background: #fff7ed;
    color: #9a4a0b;
    font-weight: 700;
    box-shadow: 0 5px 20px rgba(15, 35, 65, .08);
    overflow-wrap: anywhere;
  }

  .refreshButton {
    background: #102a4c;
  }

  .refreshButton:hover:not(:disabled) {
    background: #1d426d;
  }

  .statusText {
    display: inline-block;
    padding: 5px 10px;
    border-radius: 20px;
    background: #fff2df;
    color: #a64b0c;
    font-size: 11px;
    font-weight: 850;
  }

  .paymentReference {
    margin-top: 18px;
    padding: 17px;
    border: 1px solid #dce8f5;
    border-radius: 12px;
    background: #f7faff;
  }

  .paymentReference button {
    margin-top: 12px;
  }

  .paidText {
    color: #15803d;
    font-weight: 800;
  }

  .rejectedText {
    color: #dc3545;
    font-weight: 800;
  }

  .revealedBankDetails {
    margin: 14px 0;
    padding: 16px;
    border: 1px solid #f4c48e;
    border-radius: 12px;
    background: #fff9f1;
  }

  .revealedBankDetails p {
    margin: 7px 0;
    color: #344b67;
  }

  .revealButton {
    margin-top: 8px;
    background: #102a4c;
  }

  .revealButton:hover:not(:disabled) {
    background: #1d426d;
  }

  .rejectionNoteBox {
    margin-top: 18px;
    padding: 17px;
    border: 1px solid #fecaca;
    border-radius: 12px;
    background: #fff7f7;
  }

  .rejectionNoteBox label {
    margin-top: 0;
  }

  .requiredText {
    color: #dc3545;
    font-size: 12px;
    font-weight: 500;
  }

  .adminNote {
    margin: 14px 0;
    padding: 14px 16px;
    border-left: 4px solid #e87520;
    border-radius: 8px;
    background: #fff8f1;
  }

  .adminNote p {
    margin-bottom: 0;
  }

  .withdrawalTimeline {
    margin-top: 20px;
    padding: 20px;
    border: 1px solid #e3eaf3;
    border-radius: 14px;
    background: #f8fafd;
  }

  .withdrawalTimeline h4 {
    margin: 0 0 20px;
    color: #102a4c;
    font-size: 16px;
    font-weight: 850;
  }

  .timelineStep {
    position: relative;
    display: flex;
    gap: 14px;
    padding-bottom: 22px;
  }

  .timelineStep:last-child {
    padding-bottom: 0;
  }

  .timelineStep:not(:last-child)::before {
    position: absolute;
    top: 31px;
    bottom: 0;
    left: 14px;
    border-left: 2px solid #d6e0ed;
    content: "";
  }

  .timelineMarker {
    z-index: 1;
    display: flex;
    width: 30px;
    height: 30px;
    min-width: 30px;
    align-items: center;
    justify-content: center;
    border-radius: 50%;
    background: #e2e8f0;
    color: #475569;
    font-size: 13px;
    font-weight: 800;
  }

  .timelineDone {
    background: #dcfce7;
    color: #166534;
  }

  .timelineContent {
    min-width: 0;
    padding-top: 5px;
  }

  .timelineContent strong {
    color: #344b67;
    font-size: 14px;
  }

  .timelineContent p {
    margin: 5px 0;
    color: #64748b;
    font-size: 12px;
  }

  .timelineCurrent {
    display: inline-block;
    margin-top: 6px;
    padding: 4px 8px;
    border-radius: 20px;
    background: #fff0df;
    color: #bd5410;
    font-size: 10px;
    font-weight: 850;
  }

  .timelineRejection {
    margin-top: 9px;
    padding: 12px;
    border-radius: 9px;
    background: #fff1f2;
    color: #991b1b;
  }

  .timelineRejection p {
    margin-bottom: 0;
    color: #991b1b;
  }

  @media (max-width: 700px) {
    .adminPage {
      padding: 15px 10px 35px;
    }

    .adminCard {
      padding: 20px 15px;
      border-radius: 16px;
    }

    .dashboardHeader {
      align-items: flex-start;
      padding: 21px 17px;
    }

    .dashboardHeader .logout {
      width: 100%;
    }

    .stats, .jobStats {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px;
    }

    .stats div {
      padding: 17px 14px;
    }

    .stats strong {
      font-size: 24px;
    }

    .item {
      padding: 17px;
    }

    .actions button {
      flex: 1 1 auto;
    }

    h2 {
      font-size: 19px;
    }
  }

  @media (max-width: 360px) {
    .stats, .jobStats {
      grid-template-columns: 1fr;
    }
  }
`}</style>
    </main>
  );
}
