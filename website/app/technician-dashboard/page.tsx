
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

type Notification = {
  id: string;
  title: string;
  message: string;
  type: string;
  is_read: boolean;
  created_at: string;
  related_job_id: string | null;
};

const C = {
  navy: "#102a43",
  navy2: "#183b56",
  orange: "#f97316",
  background: "#f4f7fb",
  white: "#ffffff",
  text: "#172b3a",
  muted: "#64748b",
  border: "#e5eaf1",
  green: "#15803d",
  red: "#dc2626",
};

const styles: Record<string, React.CSSProperties> = {
  page: {
    minHeight: "100vh",
    background: C.background,
    color: C.text,
    fontFamily: "Arial, sans-serif",
    padding: "22px 15px 55px",
  },
  container: {
    maxWidth: 1180,
    margin: "0 auto",
  },
  header: {
    background: `linear-gradient(120deg, ${C.navy}, ${C.navy2})`,
    color: C.white,
    borderRadius: 22,
    padding: "30px",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 20,
    boxShadow: "0 12px 30px rgba(16,42,67,.15)",
  },
  card: {
    background: C.white,
    border: `1px solid ${C.border}`,
    borderRadius: 18,
    padding: 22,
    boxShadow: "0 5px 20px rgba(16,42,67,.035)",
    minWidth: 0,
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit,minmax(210px,1fr))",
    gap: 16,
    marginTop: 20,
  },
  section: {
    marginTop: 22,
    background: C.white,
    border: `1px solid ${C.border}`,
    borderRadius: 18,
    padding: 23,
    boxShadow: "0 5px 20px rgba(16,42,67,.035)",
  },
  title: {
    color: C.navy,
    fontSize: 21,
    fontWeight: 800,
    margin: "0 0 7px",
  },
  muted: {
    color: C.muted,
    fontSize: 13,
    lineHeight: 1.7,
    margin: "5px 0",
  },
  label: {
    display: "block",
    fontSize: 13,
    fontWeight: 700,
    color: "#334155",
    marginBottom: 7,
  },
  input: {
    width: "100%",
    padding: "13px 14px",
    border: "1px solid #cbd5e1",
    borderRadius: 10,
    fontSize: 15,
    boxSizing: "border-box",
    marginBottom: 16,
    background: "#fff",
    color: C.text,
    outlineColor: C.orange,
  },
  button: {
    border: 0,
    borderRadius: 10,
    padding: "12px 17px",
    fontSize: 13,
    fontWeight: 800,
    cursor: "pointer",
    transition: "opacity .2s",
  },
  primary: {
    background: C.orange,
    color: "#fff",
  },
  navyButton: {
    background: C.navy,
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
  lightButton: {
    background: "#fff",
    color: C.navy,
    border: "1px solid #dbe4ee",
  },
  job: {
    border: `1px solid ${C.border}`,
    padding: 19,
    borderRadius: 15,
    background: "#fff",
    minWidth: 0,
  },
  divider: {
    border: 0,
    borderTop: `1px solid ${C.border}`,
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
  switch ((status || "").toLowerCase()) {
    case "approved":
    case "completed":
    case "accepted":
    case "paid":
      return { background: "#dcfce7", color: "#166534" };
    case "rejected":
    case "cancelled":
    case "failed":
      return { background: "#fee2e2", color: "#991b1b" };
    case "in_progress":
    case "assigned":
    case "pending":
    case "sent":
    case "processing":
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
        padding: "6px 11px",
        borderRadius: 30,
        fontSize: 10,
        fontWeight: 800,
        background: colors.background,
        color: colors.color,
        textTransform: "uppercase",
        letterSpacing: ".4px",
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
      number: number.length >= 4 ? `•••• ${number.slice(-4)}` : "Hidden",
    };
  } catch {
    return {
      bank: "Bank transfer",
      name: "",
      number: "Hidden",
    };
  }
}

function StatCard({
  label,
  value,
  note,
  accent,
  icon,
}: {
  label: string;
  value: string;
  note: string;
  accent: string;
  icon: string;
}) {
  return (
    <div style={styles.card}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ color: C.muted, fontSize: 13, fontWeight: 700 }}>
          {label}
        </span>
        <span
          style={{
            width: 39,
            height: 39,
            display: "grid",
            placeItems: "center",
            borderRadius: 12,
            background: `${accent}15`,
            color: accent,
            fontSize: 20,
          }}
        >
          {icon}
        </span>
      </div>
      <h2 style={{ fontSize: 23, margin: "17px 0 5px", color: accent, overflowWrap: "anywhere" }}>
        {value}
      </h2>
      <p style={styles.muted}>{note}</p>
    </div>
  );
}

export default function TechnicianDashboardPage() {
  const router = useRouter();

  const [technician, setTechnician] = useState<Technician | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [availableJobs, setAvailableJobs] = useState<Job[]>([]);
  const [withdrawalHistory, setWithdrawalHistory] = useState<Withdrawal[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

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

  const loadNotifications = useCallback(async (userId: string) => {
    const { data, error } = await supabase
      .from("notifications")
      .select("id, title, message, type, is_read, created_at, related_job_id")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(20);

    if (error) throw error;
    setNotifications((data || []) as Notification[]);
  }, []);

  async function markNotificationRead(notificationId: string) {
    const { error } = await supabase.rpc("mark_notification_read", {
      p_notification_id: notificationId,
    });

    if (error) {
      showError(`Unable to mark notification as read: ${error.message}`);
      return;
    }

    setNotifications((current) =>
      current.map((notification) =>
        notification.id === notificationId
          ? { ...notification, is_read: true }
          : notification
      )
    );
  }

  const unreadNotifications = notifications.filter(
    (notification) => !notification.is_read
  ).length;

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
        error instanceof Error ? error.message : "Unable to refresh dashboard."
      );
    } finally {
      setRefreshing(false);
    }
  }, [technician, loadJobs, loadAvailableJobs, loadWallet, loadWithdrawalHistory]);

  useEffect(() => {
    let active = true;
    let notificationTimer: ReturnType<typeof setInterval> | undefined;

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

        // Notifications are separate from the main dashboard load, so a
        // notification read error will not prevent jobs or wallet data loading.
        try {
          await loadNotifications(authData.user.id);
        } catch (notificationError) {
          console.error("Unable to load technician notifications:", notificationError);
        }

        notificationTimer = setInterval(() => {
          if (!active) return;
          loadNotifications(authData.user.id).catch((notificationError) => {
            console.error("Unable to refresh technician notifications:", notificationError);
          });
        }, 30000);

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
      if (notificationTimer) clearInterval(notificationTimer);
    };
  }, [
    router,
    loadJobs,
    loadAvailableJobs,
    loadWallet,
    loadWithdrawalHistory,
    loadNotifications,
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
        await Promise.all([loadJobs(technician.id), loadWallet()]);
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
        <div style={{ ...styles.card, maxWidth: 480, margin: "100px auto", textAlign: "center" }}>
          <h2 style={{ color: C.navy }}>AbujaFix</h2>
          <p style={styles.muted}>Preparing your professional dashboard...</p>
        </div>
      </main>
    );
  }

  if (!technician) {
    return (
      <main style={styles.page}>
        <div style={{ ...styles.card, maxWidth: 520, margin: "70px auto" }}>
          <h2 style={styles.title}>Technician account unavailable</h2>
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
            <div style={{ display: "flex", alignItems: "center", gap: 9, marginBottom: 13 }}>
              <span style={{ background: C.orange, width: 10, height: 10, borderRadius: "50%" }} />
              <span style={{ color: "#fed7aa", fontSize: 11, fontWeight: 800, letterSpacing: 2 }}>
                ABUJAFIX PROFESSIONAL NETWORK
              </span>
            </div>

            <h1 style={{ margin: 0, fontSize: 29, lineHeight: 1.2 }}>
              Technician Dashboard
            </h1>

            <p style={{ color: "#dbeafe", margin: "10px 0 5px", fontSize: 15 }}>
              Welcome back, <strong>{technician.full_name}</strong>
            </p>

            <span style={{ display: "inline-block", marginTop: 8, background: "rgba(255,255,255,.12)", padding: "7px 12px", borderRadius: 30, fontSize: 12, color: "#fff" }}>
              {technician.service_category}
            </span>
          </div>

          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "flex-start" }}>
            <div style={{ position: "relative" }}>
              <button
                type="button"
                aria-label={`Notifications${unreadNotifications ? `, ${unreadNotifications} unread` : ""}`}
                aria-expanded={notificationsOpen}
                style={{
                  ...styles.button,
                  ...styles.lightButton,
                  position: "relative",
                  paddingRight: 19,
                }}
                onClick={() => setNotificationsOpen((open) => !open)}
              >
                🔔 Notifications
                {unreadNotifications > 0 && (
                  <span
                    style={{
                      position: "absolute",
                      top: -8,
                      right: -7,
                      minWidth: 20,
                      height: 20,
                      padding: "0 5px",
                      borderRadius: 20,
                      display: "grid",
                      placeItems: "center",
                      background: "#dc2626",
                      color: "#fff",
                      fontSize: 11,
                      fontWeight: 800,
                      border: "2px solid #fff",
                    }}
                  >
                    {unreadNotifications > 99 ? "99+" : unreadNotifications}
                  </span>
                )}
              </button>

              {notificationsOpen && (
                <div
                  style={{
                    position: "absolute",
                    top: "calc(100% + 10px)",
                    right: 0,
                    width: 350,
                    maxWidth: "85vw",
                    maxHeight: 420,
                    overflowY: "auto",
                    background: "#fff",
                    color: C.text,
                    border: `1px solid ${C.border}`,
                    borderRadius: 14,
                    boxShadow: "0 14px 35px rgba(15,23,42,.22)",
                    zIndex: 100,
                  }}
                >
                  <div
                    style={{
                      padding: "14px 16px",
                      borderBottom: `1px solid ${C.border}`,
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 10,
                    }}
                  >
                    <strong style={{ color: C.navy }}>Notifications</strong>
                    <span style={{ color: C.muted, fontSize: 12 }}>
                      {unreadNotifications} unread
                    </span>
                  </div>

                  {notifications.length === 0 ? (
                    <p style={{ padding: "8px 16px", color: C.muted, fontSize: 13 }}>
                      You have no notifications yet.
                    </p>
                  ) : (
                    notifications.map((notification) => (
                      <button
                        type="button"
                        key={notification.id}
                        onClick={() => {
                          if (!notification.is_read) {
                            void markNotificationRead(notification.id);
                          }
                          setNotificationsOpen(false);
                        }}
                        style={{
                          display: "block",
                          width: "100%",
                          textAlign: "left",
                          padding: "13px 16px",
                          border: 0,
                          borderBottom: `1px solid ${C.border}`,
                          background: notification.is_read ? "#fff" : "#fff7ed",
                          color: C.text,
                          cursor: notification.is_read ? "default" : "pointer",
                        }}
                      >
                        <span
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: 10,
                          }}
                        >
                          <strong style={{ fontSize: 13, color: C.navy }}>
                            {notification.title}
                          </strong>
                          {!notification.is_read && (
                            <span
                              aria-label="Unread"
                              style={{
                                width: 8,
                                height: 8,
                                flex: "0 0 8px",
                                borderRadius: "50%",
                                background: C.orange,
                              }}
                            />
                          )}
                        </span>
                        <span
                          style={{
                            display: "block",
                            marginTop: 5,
                            fontSize: 12,
                            lineHeight: 1.5,
                            color: "#475569",
                          }}
                        >
                          {notification.message}
                        </span>
                        <span
                          style={{
                            display: "block",
                            marginTop: 7,
                            fontSize: 10,
                            color: C.muted,
                          }}
                        >
                          {new Date(notification.created_at).toLocaleString()}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>

            <button
              style={{ ...styles.button, ...styles.lightButton }}
              onClick={refreshDashboard}
              disabled={refreshing}
            >
              {refreshing ? "Refreshing..." : "↻ Refresh"}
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
          <div role="status" style={{ marginTop: 18, padding: "14px 17px", borderRadius: 11, background: "#dcfce7", color: "#166534", fontSize: 14 }}>
            ✓ {message}
          </div>
        )}

        {errorMessage && (
          <div role="alert" style={{ marginTop: 18, padding: "14px 17px", borderRadius: 11, background: "#fee2e2", color: "#991b1b", fontSize: 14 }}>
            {errorMessage}
          </div>
        )}

        <section style={styles.grid}>
          <StatCard
            label="Available Earnings"
            value={walletLoading ? "Loading..." : money(availableEarnings)}
            note="Ready for withdrawal"
            accent={C.green}
            icon="₦"
          />
          <StatCard
            label="Pending Earnings"
            value={walletLoading ? "Loading..." : money(pendingEarnings)}
            note="Awaiting clearance"
            accent="#b45309"
            icon="◷"
          />
          <StatCard
            label="Total Earnings"
            value={walletLoading ? "Loading..." : money(totalEarnings)}
            note="Your total earnings"
            accent="#155eef"
            icon="↗"
          />
          <StatCard
            label="Assigned Jobs"
            value={String(jobs.length)}
            note="Jobs assigned to you"
            accent={C.navy}
            icon="▣"
          />
        </section>

        <section style={styles.section}>
          <h2 style={styles.title}>My Wallet</h2>
          <p style={styles.muted}>
            Monitor your earnings and track funds available for withdrawal.
          </p>

          <div style={{ ...styles.grid, marginTop: 15 }}>
            <div style={{ background: "#f0fdf4", borderRadius: 13, padding: 17 }}>
              <p style={styles.muted}>Available balance</p>
              <h2 style={{ color: C.green, margin: "8px 0", fontSize: 22 }}>
                {walletLoading ? "Loading..." : money(availableEarnings)}
              </h2>
            </div>
            <div style={{ background: "#fffbeb", borderRadius: 13, padding: 17 }}>
              <p style={styles.muted}>Pending balance</p>
              <h2 style={{ color: "#b45309", margin: "8px 0", fontSize: 22 }}>
                {walletLoading ? "Loading..." : money(pendingEarnings)}
              </h2>
            </div>
            <div style={{ background: "#eff6ff", borderRadius: 13, padding: 17 }}>
              <p style={styles.muted}>Total earnings</p>
              <h2 style={{ color: "#155eef", margin: "8px 0", fontSize: 22 }}>
                {walletLoading ? "Loading..." : money(totalEarnings)}
              </h2>
            </div>
          </div>

          <p style={{ ...styles.muted, marginTop: 16 }}>
            Withdrawals are reviewed and processed by AbujaFix administrators.
          </p>
        </section>

        <section style={styles.section}>
          <h2 style={styles.title}>Request Withdrawal</h2>
          <p style={styles.muted}>
            Submit your bank details and the amount you want to withdraw.
          </p>

          <div style={{ maxWidth: 650, marginTop: 20 }}>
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
              {submittingWithdrawal ? "Submitting..." : "Submit Withdrawal Request →"}
            </button>

            <p style={styles.muted}>
              Your account number is masked when displayed in your withdrawal history.
            </p>
          </div>
        </section>

        <section style={styles.section}>
          <h2 style={styles.title}>Withdrawal History</h2>
          <p style={styles.muted}>
            View your withdrawal requests and administrator decisions.
          </p>

          {historyLoading ? (
            <p style={styles.muted}>Loading withdrawal history...</p>
          ) : withdrawalHistory.length === 0 ? (
            <div style={{ background: "#f8fafc", borderRadius: 12, padding: 20, marginTop: 15 }}>
              <p style={styles.muted}>You have not made any withdrawal requests yet.</p>
            </div>
          ) : (
            <div style={{ display: "grid", gap: 13, marginTop: 18 }}>
              {withdrawalHistory.map((withdrawal) => {
                const destination = getDestination(withdrawal.destination);

                return (
                  <article key={withdrawal.id} style={styles.job}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                      <h3 style={{ margin: 0, fontSize: 21, color: C.navy }}>
                        {money(Number(withdrawal.amount), withdrawal.currency || "NGN")}
                      </h3>
                      <Status value={withdrawal.status} />
                    </div>

                    <div style={{ ...styles.divider, margin: "14px 0" }} />

                    <p style={styles.muted}>Bank: <strong>{destination.bank}</strong></p>
                    <p style={styles.muted}>Account name: <strong>{destination.name}</strong></p>
                    <p style={styles.muted}>Account number: <strong>{destination.number}</strong></p>
                    <p style={styles.muted}>Method: {withdrawal.withdrawal_method}</p>
                    <p style={styles.muted}>
                      Requested: {new Date(withdrawal.created_at).toLocaleString("en-NG")}
                    </p>

                    {withdrawal.admin_note && (
                      <div style={{ padding: 13, borderRadius: 10, background: "#fff7ed", color: "#9a3412", marginTop: 12 }}>
                        <strong>Administrator's note</strong>
                        <p style={{ marginBottom: 0, fontSize: 13 }}>{withdrawal.admin_note}</p>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <section style={styles.section}>
          <div>
            <h2 style={styles.title}>Available Jobs</h2>
            <p style={styles.muted}>
              New customer requests available through the AbujaFix professional network.
            </p>
          </div>

          {availableJobs.length === 0 ? (
            <div style={{ background: "#f8fafc", borderRadius: 13, padding: 20, marginTop: 16 }}>
              <p style={{ margin: 0, fontWeight: 700, color: C.navy }}>
                No available jobs right now
              </p>
              <p style={styles.muted}>
                New jobs matching your service category will appear here. Check again later.
              </p>
            </div>
          ) : (
            <div style={{ display: "grid", gap: 15, marginTop: 18 }}>
              {availableJobs.map((job) => (
                <article key={job.id} style={styles.job}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
                    <h3 style={{ margin: 0, color: C.navy, fontSize: 17 }}>
                      {job.service_category}
                    </h3>
                    <Status value={job.status} />
                  </div>

                  <div style={{ margin: "15px 0", lineHeight: 1.9, fontSize: 14 }}>
                    <p><strong>Customer:</strong> {job.customer_name}</p>
                    <p><strong>Location:</strong> {job.location}</p>
                    <p><strong>Description:</strong> {job.description || "No description provided"}</p>
                  </div>

                  <button
                    style={{ ...styles.button, ...styles.green }}
                    disabled={acceptingJob === job.id}
                    onClick={() => acceptJob(job.id)}
                  >
                    {acceptingJob === job.id ? "Accepting..." : "Accept This Job"}
                  </button>
                </article>
              ))}
            </div>
          )}
        </section>

        <section style={styles.section}>
          <h2 style={styles.title}>My Assigned Jobs</h2>
          <p style={styles.muted}>
            Manage accepted jobs, submit quotations and update job progress.
          </p>

          {jobs.length === 0 ? (
            <div style={{ background: "#f8fafc", borderRadius: 13, padding: 20, marginTop: 16 }}>
              <p style={{ margin: 0, fontWeight: 700, color: C.navy }}>
                No assigned jobs yet
              </p>
              <p style={styles.muted}>
                Jobs you accept or that are assigned to you will appear here.
              </p>
            </div>
          ) : (
            <div style={{ display: "grid", gap: 16, marginTop: 18 }}>
              {jobs.map((job) => {
                const quoteStatus = job.quote_status || "not_sent";
                const jobStatus = (job.status || "").toLowerCase();

                const canSubmitQuote =
                  ["assigned", "in_progress"].includes(jobStatus) &&
                  ["not_sent", "rejected"].includes(quoteStatus.toLowerCase());

                return (
                  <article key={job.id} style={styles.job}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
                      <h3 style={{ margin: 0, color: C.navy, fontSize: 17 }}>
                        {job.service_category}
                      </h3>
                      <Status value={job.status} />
                    </div>

                    <div style={{ margin: "15px 0", lineHeight: 1.9, fontSize: 14 }}>
                      <p><strong>Customer:</strong> {job.customer_name}</p>
                      <p><strong>Phone:</strong> {job.phone}</p>
                      <p><strong>Location:</strong> {job.location}</p>
                      <p><strong>Description:</strong> {job.description || "No description provided"}</p>

                      {job.quoted_amount != null && (
                        <p>
                          <strong>Quoted amount:</strong> {money(Number(job.quoted_amount))}
                        </p>
                      )}

                      <p style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                        <strong>Quote status:</strong>
                        <Status value={quoteStatus} />
                      </p>
                    </div>

                    {canSubmitQuote && (
                      <div style={{ background: "#f8fafc", padding: 16, borderRadius: 12, margin: "16px 0" }}>
                        <h4 style={{ margin: "0 0 13px", color: C.navy }}>
                          Submit your quotation
                        </h4>

                        <label style={styles.label}>Service Quotation (₦)</label>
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
                      <p style={{ color: "#92400e", fontSize: 13 }}>
                        Your quotation has been sent to the customer for approval.
                      </p>
                    )}

                    {quoteStatus === "accepted" && (
                      <p style={{ color: C.green, fontWeight: 700, fontSize: 13 }}>
                        ✓ The customer has accepted your quotation.
                      </p>
                    )}

                    {quoteStatus === "rejected" && (
                      <p style={{ color: "#b91c1c", fontSize: 13 }}>
                        Your previous quotation was rejected. You may submit a new one if the job is still eligible.
                      </p>
                    )}

                    <div style={{ display: "flex", gap: 9, flexWrap: "wrap", marginTop: 14 }}>
                      {jobStatus === "assigned" && (
                        <button
                          style={{ ...styles.button, ...styles.navyButton }}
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
                    </div>

                    {jobStatus === "completed" && (
                      <p style={{ color: C.green, fontWeight: 700, fontSize: 13, marginTop: 15 }}>
                        ✓ This job has been completed.
                      </p>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <footer style={{ textAlign: "center", padding: "35px 10px 0", color: C.muted, fontSize: 13 }}>
          <strong style={{ color: C.navy, fontSize: 17 }}>AbujaFix</strong>
          <p>Find Trusted Technicians. Fix It Fast.</p>
          <p>Technician Professional Portal</p>
        </footer>
      </div>
    </main>
  );
}
 