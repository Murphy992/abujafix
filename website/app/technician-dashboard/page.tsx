
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../supabase";

type Technician = {
  id: string;
  full_name: string;
  service_category: string;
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
  created_at: string;
  quoted_amount?: number | null;
  quote_status?: string;
};

type Withdrawal = {
  id: string;
  amount: number;
  currency: string;
  withdrawal_method: string;
  destination: string;
  status: string;
  admin_note: string | null;
  created_at: string;
};

export default function TechnicianDashboardPage() {
  const router = useRouter();

  const [technician, setTechnician] = useState<Technician | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [availableJobs, setAvailableJobs] = useState<Job[]>([]);
  const [acceptingJob, setAcceptingJob] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [updatingJob, setUpdatingJob] = useState("");
  const [quoteAmounts, setQuoteAmounts] = useState<Record<string, string>>({});
  const [submittingQuote, setSubmittingQuote] = useState("");

  // Wallet
  const [availableEarnings, setAvailableEarnings] = useState(0);
  const [pendingEarnings, setPendingEarnings] = useState(0);
  const [totalEarnings, setTotalEarnings] = useState(0);
  const [walletLoading, setWalletLoading] = useState(false);

  // Withdrawal form
  const [withdrawalAmount, setWithdrawalAmount] = useState("");
  const [bankName, setBankName] = useState("");
  const [accountName, setAccountName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [submittingWithdrawal, setSubmittingWithdrawal] = useState(false);
  const [withdrawalMessage, setWithdrawalMessage] = useState("");

  // Withdrawal history
  const [withdrawalHistory, setWithdrawalHistory] = useState<Withdrawal[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  async function loadJobs(technicianId: string) {
    const { data, error } = await supabase
      .from("jobs")
      .select(
        "id, customer_name, phone, service_category, location, description, status, created_at, quoted_amount, quote_status"
      )
      .eq("assigned_technician_id", technicianId)
      .order("created_at", { ascending: false });

    if (error) {
      setMessage(error.message);
      return;
    }

    setJobs(data || []);
  }

  async function loadWithdrawalHistory(technicianId: string) {
    setHistoryLoading(true);

    const { data, error } = await supabase
      .from("withdrawal_requests")
      .select(
        "id, amount, currency, withdrawal_method, destination, status, admin_note, created_at"
      )
      .eq("technician_id", technicianId)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Withdrawal history error:", error.message);
    } else {
      setWithdrawalHistory((data || []) as Withdrawal[]);
    }

    setHistoryLoading(false);
  }

  async function loadWallet() {
    setWalletLoading(true);

    const { data, error } = await supabase.rpc(
      "get_technician_wallet_summary"
    );

    if (error) {
      setMessage(error.message);
    } else {
      setAvailableEarnings(Number(data?.available_earnings ?? 0));
      setPendingEarnings(Number(data?.pending_earnings ?? 0));
      setTotalEarnings(Number(data?.total_earnings ?? 0));
    }

    setWalletLoading(false);
  }

  useEffect(() => {
    let active = true;

    async function loadDashboard() {
      const { data: authData, error: authError } =
        await supabase.auth.getUser();

      if (authError || !authData.user) {
        router.replace("/technician-login");
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from("technicians")
        .select("id, full_name, service_category, status")
        .eq("user_id", authData.user.id)
        .maybeSingle();

      if (
        profileError ||
        !profile ||
        profile.status.toLowerCase() !== "approved"
      ) {
        await supabase.auth.signOut();
        router.replace("/technician-login");
        return;
      }

      const { data: availableJobsData, error: availableJobsError } =
        await supabase.rpc("get_available_jobs");

      if (!active) return;

      setTechnician(profile);

      await loadJobs(profile.id);
      if (!active) return;

      await loadWallet();
      if (!active) return;

      await loadWithdrawalHistory(profile.id);
      if (!active) return;

      if (availableJobsError) {
        setMessage(availableJobsError.message);
      } else {
        setAvailableJobs(availableJobsData || []);
      }

      setLoading(false);
    }

    loadDashboard();

    return () => {
      active = false;
    };
  }, [router]);

  async function updateJobStatus(jobId: string, status: string) {
    setMessage("");
    setUpdatingJob(jobId);

    if (status === "completed") {
      const { error } = await supabase.rpc("complete_abujafix_job", {
        p_job_id: jobId,
      });

      if (error) {
        setMessage(error.message);
        setUpdatingJob("");
        return;
      }

      await loadWallet();
    } else {
      const { error } = await supabase
        .from("jobs")
        .update({ status })
        .eq("id", jobId);

      if (error) {
        setMessage(error.message);
        setUpdatingJob("");
        return;
      }
    }

    if (technician) {
      await loadJobs(technician.id);
      await loadWithdrawalHistory(technician.id);
    }

    setMessage(
      status === "completed"
        ? "Job completed successfully. Your earnings are now available."
        : "Job status updated successfully."
    );

    setUpdatingJob("");
  }

  async function submitWithdrawal() {
    setWithdrawalMessage("");

    const amount = Number(withdrawalAmount);

    if (!Number.isFinite(amount) || amount <= 0) {
      setWithdrawalMessage("Enter a valid withdrawal amount.");
      return;
    }

    if (amount > availableEarnings) {
      setWithdrawalMessage("Your available balance is insufficient.");
      return;
    }

    if (!bankName.trim() || !accountName.trim() || !accountNumber.trim()) {
      setWithdrawalMessage("Complete all bank account details.");
      return;
    }

    if (!/^\d{10}$/.test(accountNumber.trim())) {
      setWithdrawalMessage("Enter a valid 10-digit Nigerian account number.");
      return;
    }

    setSubmittingWithdrawal(true);

    const { error } = await supabase.rpc(
      "request_technician_withdrawal",
      {
        p_amount: amount,
        p_currency: "NGN",
        p_withdrawal_method: "bank",
        p_destination: JSON.stringify({
          bank_name: bankName.trim(),
          account_name: accountName.trim(),
          account_number: accountNumber.trim(),
        }),
        p_network: null,
      }
    );

    if (error) {
      setWithdrawalMessage(error.message);
    } else {
      setWithdrawalMessage("Withdrawal request submitted successfully.");

      setWithdrawalAmount("");
      setBankName("");
      setAccountName("");
      setAccountNumber("");

      await loadWallet();

      if (technician) {
        await loadWithdrawalHistory(technician.id);
      }
    }

    setSubmittingWithdrawal(false);
  }

  async function acceptJob(jobId: string) {
    setMessage("");
    setAcceptingJob(jobId);

    const { error } = await supabase.rpc("accept_available_job", {
      p_job_id: jobId,
    });

    if (error) {
      setMessage(error.message);
      setAcceptingJob("");
      return;
    }

    setAvailableJobs((currentJobs) =>
      currentJobs.filter((job) => job.id !== jobId)
    );

    if (technician) {
      await loadJobs(technician.id);
    }

    setMessage("Job accepted successfully.");
    setAcceptingJob("");
  }

  async function submitQuote(jobId: string) {
    setMessage("");

    const rawAmount = quoteAmounts[jobId];
    const amount = Number(rawAmount);

    if (!rawAmount || !Number.isFinite(amount) || amount <= 0) {
      setMessage("Enter a valid quote amount in naira.");
      return;
    }

    setSubmittingQuote(jobId);

    const { error } = await supabase.rpc("submit_technician_quote", {
      p_job_id: jobId,
      p_amount: amount,
    });

    if (error) {
      setMessage(error.message);
      setSubmittingQuote("");
      return;
    }

    if (technician) {
      await loadJobs(technician.id);
    }

    setQuoteAmounts((current) => ({ ...current, [jobId]: "" }));
    setMessage("Your quote has been submitted successfully.");
    setSubmittingQuote("");
  }

  async function handleSignOut() {
    await supabase.auth.signOut();
    router.replace("/technician-login");
  }

  function getMaskedDestination(destination: string) {
    try {
      const details = JSON.parse(destination);

      const accountNumber = String(details.account_number || "");

      return {
        bankName: details.bank_name || "Bank transfer",
        accountName: details.account_name || "",
        accountNumber:
          accountNumber.length >= 4
            ? `••••${accountNumber.slice(-4)}`
            : "Hidden",
      };
    } catch {
      return {
        bankName: "Bank transfer",
        accountName: "",
        accountNumber: "Hidden",
      };
    }
  }

  if (loading) {
    return (
      <main style={{ padding: "30px" }}>
        Loading technician dashboard...
      </main>
    );
  }

  if (!technician) {
    return (
      <main style={{ padding: "30px" }}>
        Unable to load technician profile.
      </main>
    );
  }

  return (
    <main
      style={{
        maxWidth: "900px",
        margin: "30px auto",
        padding: "20px",
        fontFamily: "Arial, sans-serif",
      }}
    >
      <header
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "15px",
        }}
      >
        <div>
          <h1>AbujaFix Technician</h1>
          <p>Welcome, {technician.full_name}</p>
          <p>{technician.service_category}</p>
        </div>

        <button
          onClick={handleSignOut}
          style={{
            padding: "10px 16px",
            background: "#DC2626",
            color: "white",
            border: "none",
            borderRadius: "6px",
          }}
        >
          Sign Out
        </button>
      </header>

      <hr style={{ margin: "25px 0" }} />

      {/* WALLET */}
      <section className="wallet-card">
        <h2>My Wallet</h2>

        {walletLoading ? (
          <p>Loading wallet...</p>
        ) : (
          <>
            <div>
              <p>Available Earnings</p>
              <h2>₦{availableEarnings.toLocaleString("en-NG")}</h2>
            </div>

            <div>
              <p>Pending Earnings</p>
              <h3>₦{pendingEarnings.toLocaleString("en-NG")}</h3>
            </div>

            <div>
              <p>Total Earnings</p>
              <h3>₦{totalEarnings.toLocaleString("en-NG")}</h3>
            </div>
          </>
        )}

        <p>Withdrawals are subject to admin approval.</p>
      </section>

      {/* WITHDRAWAL FORM */}
      <section className="wallet-card" style={{ marginTop: "20px" }}>
        <h2>Request Withdrawal</h2>
        <p>Withdraw your available technician earnings.</p>

        <label>Withdrawal Amount (₦)</label>
        <input
          type="number"
          min="1"
          step="0.01"
          value={withdrawalAmount}
          onChange={(e) => setWithdrawalAmount(e.target.value)}
          placeholder="Enter amount"
        />

        <label>Bank Name</label>
        <input
          type="text"
          value={bankName}
          onChange={(e) => setBankName(e.target.value)}
          placeholder="Enter bank name"
        />

        <label>Account Name</label>
        <input
          type="text"
          value={accountName}
          onChange={(e) => setAccountName(e.target.value)}
          placeholder="Enter account name"
        />

        <label>Account Number</label>
        <input
          type="text"
          inputMode="numeric"
          maxLength={10}
          value={accountNumber}
          onChange={(e) =>
            setAccountNumber(e.target.value.replace(/\D/g, ""))
          }
          placeholder="Enter 10-digit account number"
        />

        <button
          type="button"
          onClick={submitWithdrawal}
          disabled={submittingWithdrawal}
        >
          {submittingWithdrawal ? "Submitting..." : "Request Withdrawal"}
        </button>

        {withdrawalMessage && (
          <p role="status">{withdrawalMessage}</p>
        )}
      </section>

      {/* WITHDRAWAL HISTORY */}
      <section className="wallet-card" style={{ marginTop: "20px" }}>
        <h2>Withdrawal History</h2>

        {historyLoading ? (
          <p>Loading withdrawal history...</p>
        ) : withdrawalHistory.length === 0 ? (
          <p>You have not made any withdrawal requests yet.</p>
        ) : (
          <div style={{ display: "grid", gap: "15px" }}>
            {withdrawalHistory.map((withdrawal) => {
              const destination = getMaskedDestination(
                withdrawal.destination
              );

              return (
                <article
                  key={withdrawal.id}
                  style={{
                    border: "1px solid #ddd",
                    borderRadius: "8px",
                    padding: "15px",
                  }}
                >
                  <h3>
                    {withdrawal.currency}{" "}
                    {Number(withdrawal.amount).toLocaleString("en-NG")}
                  </h3>

                  <p>
                    <strong>Method:</strong>{" "}
                    {withdrawal.withdrawal_method}
                  </p>

                  <p>
                    <strong>Bank:</strong> {destination.bankName}
                  </p>

                  <p>
                    <strong>Account name:</strong>{" "}
                    {destination.accountName || "Not available"}
                  </p>

                  <p>
                    <strong>Account number:</strong>{" "}
                    {destination.accountNumber}
                  </p>

                  <p>
                    <strong>Status:</strong>{" "}
                    {withdrawal.status.replace("_", " ").toUpperCase()}
                  </p>

                  <p>
                    <strong>Requested:</strong>{" "}
                    {new Date(withdrawal.created_at).toLocaleString("en-NG")}
                  </p>

                  {withdrawal.admin_note && (
                    <p>
                      <strong>Admin note:</strong>{" "}
                      {withdrawal.admin_note}
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {message && (
        <p role="status" style={{ margin: "15px 0" }}>
          {message}
        </p>
      )}

      <hr style={{ margin: "25px 0" }} />

      <h2>Available Jobs</h2>

      {availableJobs.length === 0 ? (
        <p>No available jobs match your service category right now.</p>
      ) : (
        <section style={{ display: "grid", gap: "18px", marginTop: "20px" }}>
          {availableJobs.map((job) => (
            <article
              key={job.id}
              style={{
                border: "1px solid #ddd",
                borderRadius: "10px",
                padding: "18px",
              }}
            >
              <h3>{job.service_category}</h3>
              <p><strong>Customer:</strong> {job.customer_name}</p>
              <p><strong>Phone:</strong> {job.phone}</p>
              <p><strong>Location:</strong> {job.location}</p>
              <p>
                <strong>Description:</strong>{" "}
                {job.description || "No description provided"}
              </p>

              <button
                disabled={acceptingJob === job.id}
                onClick={() => acceptJob(job.id)}
                style={{
                  padding: "11px 16px",
                  background: "#15803D",
                  color: "white",
                  border: "none",
                  borderRadius: "6px",
                  cursor: "pointer",
                }}
              >
                {acceptingJob === job.id ? "Accepting..." : "Accept Job"}
              </button>
            </article>
          ))}
        </section>
      )}

      {message && (
        <p role="status" style={{ margin: "15px 0" }}>
          {message}
        </p>
      )}

      <hr style={{ margin: "25px 0" }} />

      <h2>My Assigned Jobs</h2>

      {jobs.length === 0 ? (
        <p>You don't have any assigned jobs yet.</p>
      ) : (
        <section style={{ display: "grid", gap: "18px", marginTop: "20px" }}>
          {jobs.map((job) => {
            const quoteStatus = job.quote_status || "not_sent";

            const canSubmitQuote =
              ["assigned", "in_progress"].includes(job.status.toLowerCase()) &&
              ["not_sent", "rejected"].includes(quoteStatus);

            return (
              <article
                key={job.id}
                style={{
                  border: "1px solid #ddd",
                  borderRadius: "10px",
                  padding: "18px",
                }}
              >
                <h3>{job.service_category}</h3>

                <p><strong>Customer:</strong> {job.customer_name}</p>
                <p><strong>Phone:</strong> {job.phone}</p>
                <p><strong>Location:</strong> {job.location}</p>

                <p>
                  <strong>Description:</strong>{" "}
                  {job.description || "No description provided"}
                </p>

                <p>
                  <strong>Status:</strong>{" "}
                  {job.status.replace("_", " ")}
                </p>

                {job.quoted_amount != null && (
                  <p>
                    <strong>Quoted amount:</strong>{" "}
                    ₦{Number(job.quoted_amount).toLocaleString("en-NG")}
                  </p>
                )}

                <p>
                  <strong>Quote status:</strong>{" "}
                  {quoteStatus.replace("_", " ")}
                </p>

                {canSubmitQuote && (
                  <div style={{ margin: "15px 0" }}>
                    <label
                      htmlFor={`quote-${job.id}`}
                      style={{ display: "block", marginBottom: "8px" }}
                    >
                      <strong>Enter your service quote (₦)</strong>
                    </label>

                    <input
                      id={`quote-${job.id}`}
                      type="number"
                      min="1"
                      step="0.01"
                      placeholder="Example: 25000"
                      value={quoteAmounts[job.id] || ""}
                      onChange={(event) =>
                        setQuoteAmounts((current) => ({
                          ...current,
                          [job.id]: event.target.value,
                        }))
                      }
                      style={{
                        width: "100%",
                        maxWidth: "300px",
                        padding: "12px",
                        border: "1px solid #ccc",
                        borderRadius: "6px",
                        marginBottom: "10px",
                      }}
                    />

                    <br />

                    <button
                      disabled={submittingQuote === job.id}
                      onClick={() => submitQuote(job.id)}
                      style={{
                        padding: "11px 16px",
                        background: "#155EEF",
                        color: "white",
                        border: "none",
                        borderRadius: "6px",
                        cursor: "pointer",
                      }}
                    >
                      {submittingQuote === job.id
                        ? "Submitting..."
                        : "Submit Quote"}
                    </button>
                  </div>
                )}

                {quoteStatus === "sent" && (
                  <p>The quote has been sent to the customer for approval.</p>
                )}

                {quoteStatus === "accepted" && (
                  <p>The customer has accepted your quote.</p>
                )}

                {job.status.toLowerCase() === "assigned" && (
                  <button
                    disabled={updatingJob === job.id}
                    onClick={() => updateJobStatus(job.id, "in_progress")}
                    style={{
                      padding: "11px 16px",
                      background: "#155EEF",
                      color: "white",
                      border: "none",
                      borderRadius: "6px",
                      marginRight: "8px",
                    }}
                  >
                    {updatingJob === job.id ? "Updating..." : "Start Job"}
                  </button>
                )}

                {job.status.toLowerCase() === "in_progress" && (
                  <button
                    disabled={updatingJob === job.id}
                    onClick={() => updateJobStatus(job.id, "completed")}
                    style={{
                      padding: "11px 16px",
                      background: "#15803D",
                      color: "white",
                      border: "none",
                      borderRadius: "6px",
                    }}
                  >
                    {updatingJob === job.id ? "Updating..." : "Mark Completed"}
                  </button>
                )}

                {job.status.toLowerCase() === "completed" && (
                  <p>Job completed successfully.</p>
                )}
              </article>
            );
          })}
        </section>
      )}
    </main>
  );
}
