
"use client";

import { useCallback, useEffect, useState } from "react";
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
  quote_status?: string | null;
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

type WalletSummary = {
  available_earnings?: number;
  pending_earnings?: number;
  total_earnings?: number;
};

const styles: Record<string, React.CSSProperties> = {
  page: {
    minHeight: "100vh",
    background: "#f4f7fb",
    color: "#172033",
    fontFamily: "Arial, sans-serif",
    padding: "24px 16px 60px",
  },
  container: {
    maxWidth: "1120px",
    margin: "0 auto",
  },
  header: {
    background: "#102a43",
    color: "#fff",
    padding: "25px",
    borderRadius: "18px",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "16px",
  },
  card: {
    background: "#fff",
    border: "1px solid #e5eaf1",
    borderRadius: "16px",
    padding: "22px",
    boxShadow: "0 4px 16px rgba(16,42,67,0.04)",
    minWidth: 0,
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
    gap: "16px",
    marginTop: "22px",
  },
  sectionTitle: {
    fontSize: "21px",
    fontWeight: 800,
    margin: "0 0 8px",
    color: "#102a43",
  },
  muted: {
    color: "#64748b",
    fontSize: "14px",
    lineHeight: 1.6,
  },
  label: {
    display: "block",
    fontSize: "13px",
    fontWeight: 700,
    marginBottom: "7px",
    color: "#334155",
  },
  input: {
    width: "100%",
    padding: "12px 13px",
    border: "1px solid #cbd5e1",
    borderRadius: "9px",
    fontSize: "15px",
    boxSizing: "border-box",
    marginBottom: "15px",
    background: "#fff",
    color: "#172033",
  },
  button: {
    border: 0,
    borderRadius: "9px",
    padding: "12px 17px",
    fontSize: "14px",
    fontWeight: 700,
    cursor: "pointer",
  },
  primary: {
    background: "#155eef",
    color: "#fff",
  },
  green: {
    background: "#15803d",
    color: "#fff",
  },
  red: {
    background: "#dc2626",
    color: "#fff",
  },
  dark: {
    background: "#fff",
    color: "#102a43",
    border: "1px solid #dbe4ee",
  },
  job: {
    border: "1px solid #e2e8f0",
    padding: "18px",
    borderRadius: "13px",
    background: "#fff",
  },
  divider: {
    border: 0,
    borderTop: "1px solid #e5eaf1",
    margin: "25px 0",
  },
};

function money(value: number, currency = "NGN") {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);
}

function statusColor(status: string) {
  switch (status.toLowerCase()) {
    case "approved":
    case "completed":
    case "accepted":
      return { background: "#dcfce7", color: "#166534" };
    case "rejected":
    case "cancelled":
      return { background: "#fee2e2", color: "#991b1b" };
    case "in_progress":
    case "assigned":
    case "pending":
    case "sent":
      return { background: "#fef3c7", color: "#92400e" };
    default:
      return { background: "#e2e8f0", color: "#334155" };
  }
}

function Status({ value }: { value: string }) {
  const colors = statusColor(value || "unknown");

  return (
    <span
      style={{
        display: "inline-block",
        padding: "6px 10px",
        borderRadius: "20px",
        fontSize: "11px",
        fontWeight: 800,
        background: colors.background,
        color: colors.color,
        textTransform: "uppercase",
      }}
    >
      {(value || "unknown").replace(/_/g, " ")}
    </span>
  );
}

function getDestination(destination: string) {
  try {
    const details = JSON.parse(destination);
    const number = String(details.account_number || "");

    return {
      bank: details.bank_name || "Bank transfer",
      name: details.account_name || "Not available",
      number: number.length >= 4
        ? `•••• ${number.slice(-4)}`
        : "Hidden",
    };
  } catch {
    return {
      bank: "Bank transfer",
      name: "",
      number: "Hidden",
    };
  }
}

export default function TechnicianDashboardPage() {
  const router = useRouter();

  const [technician, setTechnician] = useState<Technician | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [availableJobs, setAvailableJobs] = useState<Job[]>([]);
  const [withdrawalHistory, setWithdrawalHistory] = useState<Withdrawal[]>([]);

  const [availableEarnings, setAvailableEarnings] = useState(0);
  const [pendingEarnings, setPendingEarnings] = useState(0);
  const [totalEarnings, setTotalEarnings] = useState(0);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [walletLoading, setWalletLoading] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);

  const [message, setMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const [withdrawalAmount, setWithdrawalAmount] = useState("");
  const [bankName, setBankName] = useState("");
  const [accountName, setAccountName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [submittingWithdrawal, setSubmittingWithdrawal] = useState(false);

  const [acceptingJob, setAcceptingJob] = useState("");
  const [updatingJob, setUpdatingJob] = useState("");
  const [submittingQuote, setSubmittingQuote] = useState("");
  const [quoteAmounts, setQuoteAmounts] = useState<Record<string, string>>({});

  const showError = (text: string) => {
    setMessage("");
    setErrorMessage(text);
  };

  const showSuccess = (text: string) => {
    setErrorMessage("");
    setMessage(text);
  };

  const loadJobs = useCallback(async (technicianId: string) => {
    const { data, error } = await supabase
      .from("jobs")
      .select(
        "id, customer_name, phone, service_category, location, description, status, created_at, quoted_amount, quote_status"
      )
      .eq("assigned_technician_id", technicianId)
      .order("created_at", { ascending: false });

    if (error) throw error;

    setJobs((data || []) as Job[]);
  }, []);

  const loadAvailableJobs = useCallback(async () => {
    const { data, error } = await supabase.rpc("get_available_jobs");

    if (error) throw error;

    setAvailableJobs((data || []) as Job[]);
  }, []);

  const loadWallet = useCallback(async () => {
    setWalletLoading(true);

    try {
      const { data, error } = await supabase.rpc(
        "get_technician_wallet_summary"
      );

      if (error) throw error;

      const summary = data as WalletSummary | null;

      setAvailableEarnings(Number(summary?.available_earnings ?? 0));
      setPendingEarnings(Number(summary?.pending_earnings ?? 0));
      setTotalEarnings(Number(summary?.total_earnings ?? 0));
    } finally {
      setWalletLoading(false);
    }
  }, []);

  const loadWithdrawalHistory = useCallback(async (technicianId: string) => {
    setHistoryLoading(true);

    try {
      const { data, error } = await supabase
        .from("withdrawal_requests")
        .select(
          "id, amount, currency, withdrawal_method, destination, status, admin_note, created_at"
        )
        .eq("technician_id", technicianId)
        .order("created_at", { ascending: false });

      if (error) throw error;

      setWithdrawalHistory((data || []) as Withdrawal[]);
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  const refreshDashboard = useCallback(async () => {
    if (!technician) return;

    setRefreshing(true);
    setErrorMessage("");
    setMessage("");

    try {
      await Promise.all([
        loadJobs(technician.id),
        loadAvailableJobs(),
        loadWallet(),
        loadWithdrawalHistory(technician.id),
      ]);

      showSuccess("Dashboard refreshed successfully.");
    } catch (error) {
      showError(
        error instanceof Error
          ? error.message
          : "Unable to refresh dashboard."
      );
    } finally {
      setRefreshing(false);
    }
  }, [
    technician,
    loadJobs,
    loadAvailableJobs,
    loadWallet,
    loadWithdrawalHistory,
  ]);

  useEffect(() => {
    let active = true;

    async function loadDashboard() {
      setLoading(true);

      try {
        const { data: authData, error: authError } =
          await supabase.auth.getUser();

        if (!active) return;

        if (authError || !authData.user) {
          router.replace("/technician-login");
          return;
        }

        const { data: profile, error: profileError } = await supabase
          .from("technicians")
          .select("id, full_name, service_category, status")
          .eq("user_id", authData.user.id)
          .maybeSingle();

        if (!active) return;

        if (profileError) {
          throw new Error(
            `Unable to load technician profile: ${profileError.message}`
          );
        }

        if (!profile) {
          throw new Error(
            "No technician profile was found for this account. Please contact AbujaFix support."
          );
        }

        if ((profile.status || "").toLowerCase() !== "approved") {
          throw new Error(
            "Your technician application is not approved yet. Please contact AbujaFix support."
          );
        }

        setTechnician(profile as Technician);

        const results = await Promise.allSettled([
          loadJobs(profile.id),
          loadAvailableJobs(),
          loadWallet(),
          loadWithdrawalHistory(profile.id),
        ]);

        if (!active) return;

        const failed = results.find((result) => result.status === "rejected");

        if (failed && failed.status === "rejected") {
          showError(
            failed.reason instanceof Error
              ? failed.reason.message
              : "Some dashboard information could not be loaded. Please refresh."
          );
        }
      } catch (error) {
        if (!active) return;

        showError(
          error instanceof Error
            ? error.message
            : "Unable to load your technician dashboard."
        );
      } finally {
        if (active) setLoading(false);
      }
    }

    loadDashboard();

    return () => {
      active = false;
    };
  }, [
    router,
    loadJobs,
    loadAvailableJobs,
    loadWallet,
    loadWithdrawalHistory,
  ]);

  async function submitWithdrawal() {
    setErrorMessage("");
    setMessage("");

    const amount = Number(withdrawalAmount);

    if (!Number.isFinite(amount) || amount <= 0) {
      showError("Enter a valid withdrawal amount.");
      return;
    }

    if (amount > availableEarnings) {
      showError("Your available balance is insufficient.");
      return;
    }

    if (!bankName.trim() || !accountName.trim() || !accountNumber.trim()) {
      showError("Please complete all bank account details.");
      return;
    }

    if (!/^\d{10}$/.test(accountNumber.trim())) {
      showError("Enter a valid 10-digit Nigerian account number.");
      return;
    }

    setSubmittingWithdrawal(true);

    try {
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

      if (error) throw error;

      setWithdrawalAmount("");
      setBankName("");
      setAccountName("");
      setAccountNumber("");

      showSuccess("Your withdrawal request was submitted successfully.");

      await Promise.all([
        loadWallet(),
        technician
          ? loadWithdrawalHistory(technician.id)
          : Promise.resolve(),
      ]);
    } catch (error) {
      showError(
        error instanceof Error
          ? error.message
          : "Unable to submit withdrawal request."
      );
    } finally {
      setSubmittingWithdrawal(false);
    }
  }

  async function acceptJob(jobId: string) {
    setAcceptingJob(jobId);
    setErrorMessage("");
    setMessage("");

    try {
      const { error } = await supabase.rpc("accept_available_job", {
        p_job_id: jobId,
      });

      if (error) throw error;

      await Promise.all([
        loadAvailableJobs(),
        technician ? loadJobs(technician.id) : Promise.resolve(),
      ]);

      showSuccess("Job accepted successfully.");
    } catch (error) {
      showError(
        error instanceof Error ? error.message : "Unable to accept this job."
      );
    } finally {
      setAcceptingJob("");
    }
  }

  async function submitQuote(jobId: string) {
    const rawAmount = quoteAmounts[jobId];
    const amount = Number(rawAmount);

    if (!rawAmount || !Number.isFinite(amount) || amount <= 0) {
      showError("Enter a valid quotation amount in naira.");
      return;
    }

    setSubmittingQuote(jobId);
    setErrorMessage("");
    setMessage("");

    try {
      const { error } = await supabase.rpc("submit_technician_quote", {
        p_job_id: jobId,
        p_amount: amount,
      });

      if (error) throw error;

      setQuoteAmounts((current) => ({
        ...current,
        [jobId]: "",
      }));

      if (technician) await loadJobs(technician.id);

      showSuccess("Your quotation has been submitted successfully.");
    } catch (error) {
      showError(
        error instanceof Error ? error.message : "Unable to submit quotation."
      );
    } finally {
      setSubmittingQuote("");
    }
  }

  async function updateJobStatus(jobId: string, status: string) {
    setUpdatingJob(jobId);
    setErrorMessage("");
    setMessage("");

    try {
      if (status === "completed") {
        const { error } = await supabase.rpc("complete_abujafix_job", {
          p_job_id: jobId,
        });

        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("jobs")
          .update({ status })
          .eq("id", jobId);

        if (error) throw error;
      }

      if (technician) {
        await Promise.all([
          loadJobs(technician.id),
          loadWallet(),
        ]);
      }

      showSuccess(
        status === "completed"
          ? "Job completed successfully. Your wallet has been refreshed."
          : "Job status updated successfully."
      );
    } catch (error) {
      showError(
        error instanceof Error ? error.message : "Unable to update job."
      );
    } finally {
      setUpdatingJob("");
    }
  }

  async function handleSignOut() {
    const { error } = await supabase.auth.signOut();

    if (error) {
      showError(error.message);
      return;
    }

    router.replace("/technician-login");
    router.refresh();
  }

  if (loading) {
    return (
      <main style={styles.page}>
        <div style={{ ...styles.card, maxWidth: "500px", margin: "100px auto", textAlign: "center" }}>
          <h2>AbujaFix</h2>
          <p style={styles.muted}>Loading your technician dashboard...</p>
        </div>
      </main>
    );
  }

  if (!technician) {
    return (
      <main style={styles.page}>
        <div style={{ ...styles.card, maxWidth: "520px", margin: "70px auto" }}>
          <h2 style={styles.sectionTitle}>Technician account unavailable</h2>
          <p style={styles.muted}>
            {errorMessage || "We could not load your technician profile."}
          </p>
          <button
            style={{ ...styles.button, ...styles.primary }}
            onClick={() => router.replace("/technician-login")}
          >
            Return to Technician Login
          </button>
        </div>
      </main>
    );
  }

  return (
    <main style={styles.page}>
      <div style={styles.container}>
        <header style={styles.header}>
          <div>
            <p style={{ color: "#bfdbfe", fontSize: "12px", fontWeight: 800, letterSpacing: "2px", margin: "0 0 8px" }}>
              ABUJAFIX PROFESSIONAL NETWORK
            </p>
            <h1 style={{ margin: 0, fontSize: "28px" }}>
              Technician Dashboard
            </h1>
            <p style={{ color: "#dbeafe", marginBottom: 0 }}>
              Welcome back, {technician.full_name}
            </p>
            <p style={{ color: "#bfdbfe", fontSize: "13px" }}>
              {technician.service_category}
            </p>
          </div>

          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
            <button
              style={{ ...styles.button, ...styles.dark }}
              onClick={refreshDashboard}
              disabled={refreshing}
            >
              {refreshing ? "Refreshing..." : "Refresh"}
            </button>
            <button
              style={{ ...styles.button, ...styles.red }}
              onClick={handleSignOut}
            >
              Sign Out
            </button>
          </div>
        </header>

        {message && (
          <div role="status" style={{ marginTop: "18px", padding: "13px 16px", borderRadius: "10px", background: "#dcfce7", color: "#166534" }}>
            {message}
          </div>
        )}

        {errorMessage && (
          <div role="alert" style={{ marginTop: "18px", padding: "13px 16px", borderRadius: "10px", background: "#fee2e2", color: "#991b1b" }}>
            {errorMessage}
          </div>
        )}

        <section style={styles.grid}>
          <div style={styles.card}>
            <p style={styles.muted}>Available Earnings</p>
            <h2 style={{ fontSize: "25px", margin: "8px 0", color: "#15803d" }}>
              {walletLoading ? "Loading..." : money(availableEarnings)}
            </h2>
            <p style={styles.muted}>Ready for withdrawal</p>
          </div>

          <div style={styles.card}>
            <p style={styles.muted}>Pending Earnings</p>
            <h2 style={{ fontSize: "25px", margin: "8px 0", color: "#b45309" }}>
              {walletLoading ? "Loading..." : money(pendingEarnings)}
            </h2>
            <p style={styles.muted}>Awaiting clearance</p>
          </div>

          <div style={styles.card}>
            <p style={styles.muted}>Total Earnings</p>
            <h2 style={{ fontSize: "25px", margin: "8px 0", color: "#155eef" }}>
              {walletLoading ? "Loading..." : money(totalEarnings)}
            </h2>
            <p style={styles.muted}>Your earnings summary</p>
          </div>

          <div style={styles.card}>
            <p style={styles.muted}>Assigned Jobs</p>
            <h2 style={{ fontSize: "25px", margin: "8px 0" }}>
              {jobs.length}
            </h2>
            <p style={styles.muted}>Jobs assigned to you</p>
          </div>
        </section>

        <hr style={styles.divider} />

        <section style={styles.card}>
          <h2 style={styles.sectionTitle}>My Wallet</h2>
          <p style={styles.muted}>
            Your AbujaFix earnings are shown below. Withdrawals require administrator approval.
          </p>

          <div style={styles.grid}>
            <div>
              <p style={styles.muted}>Available balance</p>
              <h2>{money(availableEarnings)}</h2>
            </div>
            <div>
              <p style={styles.muted}>Pending balance</p>
              <h2>{money(pendingEarnings)}</h2>
            </div>
            <div>
              <p style={styles.muted}>Total earnings</p>
              <h2>{money(totalEarnings)}</h2>
            </div>
          </div>
        </section>

        <section style={{ ...styles.card, marginTop: "20px" }}>
          <h2 style={styles.sectionTitle}>Request Withdrawal</h2>
          <p style={styles.muted}>
            Enter your bank details and the amount you want to withdraw.
          </p>

          <div style={{ maxWidth: "600px", marginTop: "20px" }}>
            <label style={styles.label}>Withdrawal Amount (₦)</label>
            <input
              style={styles.input}
              type="number"
              min="1"
              step="0.01"
              value={withdrawalAmount}
              onChange={(event) => setWithdrawalAmount(event.target.value)}
              placeholder="Enter withdrawal amount"
            />

            <label style={styles.label}>Bank Name</label>
            <input
              style={styles.input}
              value={bankName}
              onChange={(event) => setBankName(event.target.value)}
              placeholder="Enter bank name"
            />

            <label style={styles.label}>Account Name</label>
            <input
              style={styles.input}
              value={accountName}
              onChange={(event) => setAccountName(event.target.value)}
              placeholder="Enter account name"
            />

            <label style={styles.label}>10-Digit Account Number</label>
            <input
              style={styles.input}
              type="text"
              inputMode="numeric"
              maxLength={10}
              value={accountNumber}
              onChange={(event) =>
                setAccountNumber(event.target.value.replace(/\D/g, ""))
              }
              placeholder="Enter account number"
            />

            <button
              style={{
                ...styles.button,
                ...styles.primary,
                width: "100%",
                opacity: submittingWithdrawal ? 0.6 : 1,
              }}
              onClick={submitWithdrawal}
              disabled={submittingWithdrawal}
            >
              {submittingWithdrawal ? "Submitting..." : "Submit Withdrawal Request"}
            </button>
          </div>
        </section>

        <section style={{ ...styles.card, marginTop: "20px" }}>
          <h2 style={styles.sectionTitle}>Withdrawal History</h2>
          <p style={styles.muted}>
            Track your withdrawal requests and administrator decisions.
          </p>

          {historyLoading ? (
            <p>Loading withdrawal history...</p>
          ) : withdrawalHistory.length === 0 ? (
            <p style={styles.muted}>You have not made any withdrawal requests yet.</p>
          ) : (
            <div style={{ display: "grid", gap: "14px", marginTop: "18px" }}>
              {withdrawalHistory.map((withdrawal) => {
                const destination = getDestination(withdrawal.destination);

                return (
                  <article key={withdrawal.id} style={styles.job}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                      <h3 style={{ margin: 0 }}>
                        {money(Number(withdrawal.amount), withdrawal.currency || "NGN")}
                      </h3>
                      <Status value={withdrawal.status} />
                    </div>

                    <p style={styles.muted}>Bank: {destination.bank}</p>
                    <p style={styles.muted}>Account name: {destination.name}</p>
                    <p style={styles.muted}>Account number: {destination.number}</p>
                    <p style={styles.muted}>
                      Method: {withdrawal.withdrawal_method}
                    </p>
                    <p style={styles.muted}>
                      Requested: {new Date(withdrawal.created_at).toLocaleString("en-NG")}
                    </p>

                    {withdrawal.admin_note && (
                      <div style={{ padding: "12px", borderRadius: "8px", background: "#fff7ed", color: "#9a3412" }}>
                        <strong>Administrator's note:</strong>
                        <p style={{ marginBottom: 0 }}>{withdrawal.admin_note}</p>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <hr style={styles.divider} />

        <section>
          <h2 style={styles.sectionTitle}>Available Jobs</h2>
          <p style={styles.muted}>
            New jobs available through the AbujaFix technician network.
          </p>

          {availableJobs.length === 0 ? (
            <div style={{ ...styles.card, marginTop: "15px" }}>
              <p style={styles.muted}>
                No available jobs match your service category right now. Check again later.
              </p>
            </div>
          ) : (
            <div style={{ display: "grid", gap: "15px", marginTop: "18px" }}>
              {availableJobs.map((job) => (
                <article key={job.id} style={styles.job}>
                  <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "10px" }}>
                    <h3 style={{ margin: "0 0 12px" }}>{job.service_category}</h3>
                    <Status value={job.status} />
                  </div>

                  <p><strong>Customer:</strong> {job.customer_name}</p>
                  <p><strong>Location:</strong> {job.location}</p>
                  <p><strong>Description:</strong> {job.description || "No description provided"}</p>

                  <button
                    style={{ ...styles.button, ...styles.green }}
                    disabled={acceptingJob === job.id}
                    onClick={() => acceptJob(job.id)}
                  >
                    {acceptingJob === job.id ? "Accepting..." : "Accept Job"}
                  </button>
                </article>
              ))}
            </div>
          )}
        </section>

        <hr style={styles.divider} />

        <section>
          <h2 style={styles.sectionTitle}>My Assigned Jobs</h2>
          <p style={styles.muted}>
            Manage your accepted jobs, submit quotations and update job progress.
          </p>

          {jobs.length === 0 ? (
            <div style={{ ...styles.card, marginTop: "15px" }}>
              <p style={styles.muted}>You don't have any assigned jobs yet.</p>
            </div>
          ) : (
            <div style={{ display: "grid", gap: "16px", marginTop: "18px" }}>
              {jobs.map((job) => {
                const quoteStatus = job.quote_status || "not_sent";
                const jobStatus = (job.status || "").toLowerCase();

                const canSubmitQuote =
                  ["assigned", "in_progress"].includes(jobStatus) &&
                  ["not_sent", "rejected"].includes(quoteStatus.toLowerCase());

                return (
                  <article key={job.id} style={styles.job}>
                    <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "10px" }}>
                      <h3 style={{ margin: "0 0 12px" }}>{job.service_category}</h3>
                      <Status value={job.status} />
                    </div>

                    <p><strong>Customer:</strong> {job.customer_name}</p>
                    <p><strong>Phone:</strong> {job.phone}</p>
                    <p><strong>Location:</strong> {job.location}</p>
                    <p><strong>Description:</strong> {job.description || "No description provided"}</p>

                    {job.quoted_amount != null && (
                      <p>
                        <strong>Quoted amount:</strong> {money(Number(job.quoted_amount))}
                      </p>
                    )}

                    <p>
                      <strong>Quote status:</strong> <Status value={quoteStatus} />
                    </p>

                    {canSubmitQuote && (
                      <div style={{ background: "#f8fafc", padding: "15px", borderRadius: "10px", margin: "16px 0" }}>
                        <label style={styles.label}>Your Service Quotation (₦)</label>
                        <input
                          style={styles.input}
                          type="number"
                          min="1"
                          step="0.01"
                          value={quoteAmounts[job.id] || ""}
                          onChange={(event) =>
                            setQuoteAmounts((current) => ({
                              ...current,
                              [job.id]: event.target.value,
                            }))
                          }
                          placeholder="Example: 25000"
                        />

                        <button
                          style={{ ...styles.button, ...styles.primary }}
                          disabled={submittingQuote === job.id}
                          onClick={() => submitQuote(job.id)}
                        >
                          {submittingQuote === job.id ? "Submitting..." : "Submit Quotation"}
                        </button>
                      </div>
                    )}

                    {quoteStatus === "sent" && (
                      <p style={styles.muted}>Your quotation has been sent to the customer for approval.</p>
                    )}

                    {quoteStatus === "accepted" && (
                      <p style={{ color: "#15803d", fontWeight: 700 }}>
                        The customer has accepted your quotation.
                      </p>
                    )}

                    {quoteStatus === "rejected" && (
                      <p style={{ color: "#b91c1c" }}>
                        Your previous quotation was rejected. You may submit a new one if the job is still eligible.
                      </p>
                    )}

                    {jobStatus === "assigned" && (
                      <button
                        style={{ ...styles.button, ...styles.primary, marginRight: "8px" }}
                        disabled={updatingJob === job.id}
                        onClick={() => updateJobStatus(job.id, "in_progress")}
                      >
                        {updatingJob === job.id ? "Updating..." : "Start Job"}
                      </button>
                    )}

                    {jobStatus === "in_progress" && (
                      <button
                        style={{ ...styles.button, ...styles.green }}
                        disabled={updatingJob === job.id}
                        onClick={() => updateJobStatus(job.id, "completed")}
                      >
                        {updatingJob === job.id ? "Updating..." : "Mark Job Completed"}
                      </button>
                    )}

                    {jobStatus === "completed" && (
                      <p style={{ color: "#15803d", fontWeight: 700 }}>
                        This job has been completed.
                      </p>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <footer style={{ textAlign: "center", padding: "35px 10px 0", color: "#64748b", fontSize: "13px" }}>
          <strong>AbujaFix</strong>
          <p>Connecting customers with trusted local professionals.</p>
          <p>Technician Portal</p>
        </footer>
      </div>
    </main>
  );
}
