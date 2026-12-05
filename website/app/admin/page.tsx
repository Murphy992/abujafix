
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

type Notification = {
  id: string;
  title: string;
  message: string;
  type: string;
  is_read: boolean;
  created_at: string;
  related_job_id: string | null;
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
    <div className="timeline">
      <h4>Withdrawal progress</h4>

      {stages.map((stage, index) => {
        const isDone = index <= currentIndex;
        const isCurrent = stage === currentStatus;

        return (
          <div className="timelineStep" key={stage}>
            <div className={`timelineMarker ${isDone ? "done" : ""}`}>
              {isDone ? "Γ£ô" : index + 1}
            </div>

            <div className="timelineContent">
              <strong>{labels[stage] ?? stage}</strong>

              {stageDate(stage) && (
                <p>{stageDate(stage)}</p>
              )}

              {isCurrent && (
                <span className="currentLabel">CURRENT STATUS</span>
              )}

              {stage === "rejected" && isCurrent && adminNote && (
                <div className="rejectionReason">
                  <strong>Reason:</strong>
                  <p>{adminNote}</p>
                </div>
              )}
            </div>
          </div>
        );
      })}

      {!stages.includes(currentStatus) && (
        <p>Current status: {currentStatus.toUpperCase()}</p>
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
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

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
    setRevealedWithdrawalIds(new Set());
    setRevealedBankDetails({});
  }

  async function loadNotifications(userId: string) {
    const { data, error } = await supabase
      .from("notifications")
      .select("id, title, message, type, is_read, created_at, related_job_id")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(20);

    if (error) {
      console.error("Could not load admin notifications:", error.message);
      return;
    }

    setNotifications((data ?? []) as Notification[]);
  }

  async function markNotificationRead(notificationId: string) {
    const { error } = await supabase.rpc("mark_notification_read", {
      p_notification_id: notificationId,
    });

    if (error) {
      console.error("Could not mark admin notification as read:", error.message);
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

  const unreadNotificationCount = notifications.filter(
    (notification) => !notification.is_read
  ).length;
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
    await Promise.all([loadDashboard(), loadNotifications(user.id)]);
    setChecking(false);
  }

  useEffect(() => {
    void verifyAdmin();
  }, []);

  useEffect(() => {
    if (!loggedIn) return;

    let active = true;

    const refreshNotifications = async () => {
      const { data, error } = await supabase.auth.getUser();
      if (!active || error || !data.user) return;
      await loadNotifications(data.user.id);
    };

    const intervalId = window.setInterval(() => {
      void refreshNotifications();
    }, 30000);

    return () => {
      active = false;
      window.clearInterval(intervalId);
    };
  }, [loggedIn]);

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
        .join(" ΓÇó ") || "Bank details on file";
    } catch {
      return "Bank details on file";
    }
  }

  function formatAmount(amount: number | string, currency: string) {
    const numericAmount = Number(amount);

    if (!Number.isFinite(numericAmount)) {
      return "Amount unavailable";
    }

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
    setNotifications([]);
    setNotificationsOpen(false);
    setRevealedWithdrawalIds(new Set());
    setRevealedBankDetails({});
    setTransferReferences({});
    setRejectionNotes({});
    setMessage("");
  }

  const pendingTechnicians = technicians.filter(
    (t) => t.status.toLowerCase() === "pending"
  ).length;

  const approvedTechnicians = technicians.filter(
    (t) => t.status.toLowerCase() === "approved"
  ).length;

  const pendingJobs = jobs.filter(
    (j) => j.status.toLowerCase() === "pending"
  ).length;

  const activeJobs = jobs.filter((j) =>
    ["assigned", "in_progress"].includes(j.status.toLowerCase())
  ).length;

  const completedJobs = jobs.filter(
    (j) => j.status.toLowerCase() === "completed"
  ).length;

  const pendingWithdrawals = withdrawals.filter(
    (w) => w.status.toLowerCase() === "pending"
  ).length;

  const paidWithdrawals = withdrawals.filter(
    (w) => w.status.toLowerCase() === "paid"
  ).length;

  if (checking) {
    return (
      <main className="loadingPage">
        <div className="loadingCard">
          <div className="brandMark">AF</div>
          <h2>AbujaFix Admin</h2>
          <p>Verifying administrator access...</p>
          <div className="loader" />
        </div>
        <style jsx>{`
          .loadingPage {
            min-height: 100vh;
            display: grid;
            place-items: center;
            padding: 20px;
            background: #f3f6fb;
            font-family: Arial, sans-serif;
          }
          .loadingCard {
            width: min(100%, 360px);
            padding: 35px;
            text-align: center;
            background: white;
            border: 1px solid #e5eaf1;
            border-radius: 22px;
            box-shadow: 0 15px 45px rgba(16, 42, 76, .08);
          }
          .brandMark {
            display: grid;
            place-items: center;
            width: 58px;
            height: 58px;
            margin: 0 auto 15px;
            border-radius: 17px;
            background: #e87520;
            color: white;
            font-weight: 900;
            font-size: 22px;
          }
          h2 { color: #102a4c; }
          p { color: #64748b; }
          .loader {
            width: 28px;
            height: 28px;
            margin: 20px auto 0;
            border: 3px solid #e2e8f0;
            border-top-color: #e87520;
            border-radius: 50%;
            animation: spin .8s linear infinite;
          }
          @keyframes spin { to { transform: rotate(360deg); } }
        `}</style>
      </main>
    );
  }

  return (
    <main className="adminPage">
      {!loggedIn ? (
        <div className="loginShell">
          <a href="/" className="backHome">ΓåÉ Back to AbujaFix</a>

          <div className="loginCard">
            <div className="brandMark">AF</div>
            <span className="eyebrow">ADMINISTRATION PORTAL</span>
            <h1>Welcome back</h1>
            <p className="loginDescription">
              Sign in with your authorised AbujaFix administrator account.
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

              <button className="primaryButton loginButton" type="submit" disabled={loading}>
                {loading ? "Signing in..." : "Sign In to Dashboard"}
              </button>
            </form>

            <div className="secureNotice">
              <span>≡ƒöÆ</span>
              <span>Access is restricted to authorised administrators.</span>
            </div>
          </div>
          {message && <p className="message">{message}</p>}
        </div>
      ) : (
        <div className="dashboardLayout">
          <aside className="sidebar">
            <a href="/" className="brand">
              <span className="brandIcon">AF</span>
              <span>
                <strong>AbujaFix</strong>
                <small>ADMIN CONTROL</small>
              </span>
            </a>

            <div className="sideLabel">WORKSPACE</div>
            <nav className="sideNav">
              <a className="active" href="#overview"><span>Γûª</span> Overview</a>
              <a href="#technicians"><span>ΓÖÖ</span> Technicians</a>
              <a href="#jobs"><span>Γûñ</span> Customer Jobs</a>
              <a href="#withdrawals"><span>Γéª</span> Withdrawals</a>
            </nav>

            <div className="sidebarBottom">
              <div className="adminIdentity">
                <div className="adminAvatar">A</div>
                <div>
                  <strong>Administrator</strong>
                  <small>Authorised account</small>
                </div>
              </div>
              <button className="logoutButton" onClick={handleLogout}>
                Γå¬ Sign Out
              </button>
              <a href="/" className="websiteLink">ΓåÉ Visit AbujaFix website</a>
            </div>
          </aside>

          <section className="mainArea">
            <header className="topbar">
              <div>
                <span className="topbarEyebrow">ABUJAFIX MANAGEMENT</span>
                <h1>Admin Dashboard</h1>
              </div>
              <div className="topbarRight">
                <div className="notificationWrapper">
                  <button
                    type="button"
                    className="notificationBell"
                    aria-label={`Notifications${unreadNotificationCount > 0 ? `, ${unreadNotificationCount} unread` : ""}`}
                    aria-expanded={notificationsOpen}
                    onClick={() => setNotificationsOpen((open) => !open)}
                  >
                    <span aria-hidden="true">ðŸ””</span>
                    {unreadNotificationCount > 0 && (
                      <span className="notificationBadge">
                        {unreadNotificationCount > 99 ? "99+" : unreadNotificationCount}
                      </span>
                    )}
                  </button>

                  {notificationsOpen && (
                    <div className="notificationPanel">
                      <div className="notificationPanelHeader">
                        <strong>Admin Notifications</strong>
                        <button
                          type="button"
                          className="notificationClose"
                          onClick={() => setNotificationsOpen(false)}
                        >
                          Close
                        </button>
                      </div>

                      {notifications.length === 0 ? (
                        <p className="emptyNotifications">No notifications yet.</p>
                      ) : (
                        <div className="notificationList">
                          {notifications.map((notification) => (
                            <button
                              type="button"
                              key={notification.id}
                              className={`notificationItem ${notification.is_read ? "read" : "unread"}`}
                              onClick={() => {
                                if (!notification.is_read) {
                                  void markNotificationRead(notification.id);
                                }
                              }}
                            >
                              <span className="notificationTitle">{notification.title}</span>
                              <span className="notificationMessage">{notification.message}</span>
                              <span className="notificationDate">
                                {new Date(notification.created_at).toLocaleString()}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
                <span className="adminOnline"><i /> Admin access active</span>
                <button className="mobileLogout" onClick={handleLogout}>Sign Out</button>
              </div>
            </header>

            <div className="content">
              <section id="overview" className="welcomeBanner">
                <div>
                  <span className="bannerEyebrow">CONTROL CENTRE</span>
                  <h2>Welcome to AbujaFix</h2>
                  <p>Monitor technicians, manage service requests and oversee withdrawals from one place.</p>
                </div>
                <div className="bannerSymbol">AF</div>
              </section>

              <div className="sectionHeading">
                <div>
                  <span className="sectionEyebrow">AT A GLANCE</span>
                  <h2>Business Overview</h2>
                </div>
                <button className="refreshButton" onClick={loadDashboard}>Γå╗ Refresh dashboard</button>
              </div>

              <div className="statsGrid">
                <div className="statCard">
                  <div className="statIcon orange">ΓÖÖ</div>
                  <span>Total Technicians</span>
                  <strong>{technicians.length}</strong>
                  <small>{approvedTechnicians} approved technicians</small>
                </div>
                <div className="statCard">
                  <div className="statIcon blue">Γù╖</div>
                  <span>Pending Applications</span>
                  <strong>{pendingTechnicians}</strong>
                  <small>Awaiting your review</small>
                </div>
                <div className="statCard">
                  <div className="statIcon purple">Γûñ</div>
                  <span>Total Customer Jobs</span>
                  <strong>{jobs.length}</strong>
                  <small>{pendingJobs} awaiting assignment</small>
                </div>
                <div className="statCard">
                  <div className="statIcon green">Γ£ô</div>
                  <span>Completed Jobs</span>
                  <strong>{completedJobs}</strong>
                  <small>{activeJobs} currently active</small>
                </div>
              </div>

              <section id="technicians" className="dashboardSection">
                <div className="sectionHeading">
                  <div>
                    <span className="sectionEyebrow">SERVICE PROVIDERS</span>
                    <h2>Technician Applications</h2>
                    <p>Review applications and manage technician approval.</p>
                  </div>
                  <span className="countPill">{technicians.length} applications</span>
                </div>

                <div className="miniStats">
                  <div><strong>{technicians.length}</strong><span>Total applications</span></div>
                  <div><strong>{pendingTechnicians}</strong><span>Pending review</span></div>
                  <div><strong>{approvedTechnicians}</strong><span>Approved</span></div>
                </div>

                {technicians.length === 0 ? (
                  <div className="emptyState">
                    <span>ΓÖÖ</span>
                    <h3>No technician applications yet</h3>
                    <p>New technician applications will appear here.</p>
                  </div>
                ) : (
                  <div className="recordsGrid">
                    {technicians.map((tech) => (
                      <article className="recordCard" key={tech.id}>
                        <div className="recordTop">
                          <div className="personAvatar">
                            {tech.full_name?.charAt(0)?.toUpperCase() || "T"}
                          </div>
                          <div className="recordPerson">
                            <h3>{tech.full_name}</h3>
                            <span>{tech.service_category}</span>
                          </div>
                          <span className={`statusBadge ${tech.status.toLowerCase()}`}>
                            {tech.status}
                          </span>
                        </div>

                        <div className="detailList">
                          <p><strong>Phone</strong><span>{tech.phone}</span></p>
                          <p><strong>Email</strong><span>{tech.email ?? "Not provided"}</span></p>
                          <p><strong>Location</strong><span>{tech.location}</span></p>
                          <p><strong>Experience</strong><span>{tech.experience_years} years</span></p>
                        </div>

                        {tech.description && (
                          <div className="descriptionBox">
                            <strong>About the technician</strong>
                            <p>{tech.description}</p>
                          </div>
                        )}

                        {tech.status.toLowerCase() === "pending" && (
                          <div className="buttonRow">
                            <button className="primaryButton" onClick={() => updateTechnicianStatus(tech.id, "approved")}>
                              Γ£ô Approve
                            </button>
                            <button className="dangerButton" onClick={() => updateTechnicianStatus(tech.id, "rejected")}>
                              Reject
                            </button>
                          </div>
                        )}
                      </article>
                    ))}
                  </div>
                )}
              </section>

              <section id="jobs" className="dashboardSection">
                <div className="sectionHeading">
                  <div>
                    <span className="sectionEyebrow">CUSTOMER ACTIVITY</span>
                    <h2>Customer Job Requests</h2>
                    <p>Review requests, assign approved technicians and monitor job progress.</p>
                  </div>
                  <span className="countPill">{jobs.length} jobs</span>
                </div>

                <div className="miniStats jobMiniStats">
                  <div><strong>{jobs.length}</strong><span>Total jobs</span></div>
                  <div><strong>{pendingJobs}</strong><span>Pending</span></div>
                  <div><strong>{jobs.filter((j) => j.status.toLowerCase() === "assigned").length}</strong><span>Assigned</span></div>
                  <div><strong>{jobs.filter((j) => j.status.toLowerCase() === "in_progress").length}</strong><span>In progress</span></div>
                  <div><strong>{completedJobs}</strong><span>Completed</span></div>
                  <div><strong>{jobs.filter((j) => j.status.toLowerCase() === "cancelled").length}</strong><span>Cancelled</span></div>
                </div>

                {jobs.length === 0 ? (
                  <div className="emptyState">
                    <span>Γûñ</span>
                    <h3>No customer jobs yet</h3>
                    <p>Customer service requests will appear here.</p>
                  </div>
                ) : (
                  <div className="recordsGrid">
                    {jobs.map((job) => (
                      <article className="recordCard" key={job.id}>
                        <div className="recordTop">
                          <div className="personAvatar jobAvatar">
                            {job.customer_name?.charAt(0)?.toUpperCase() || "C"}
                          </div>
                          <div className="recordPerson">
                            <h3>{job.customer_name}</h3>
                            <span>{job.service_category}</span>
                          </div>
                          <span className={`statusBadge ${job.status.toLowerCase()}`}>
                            {job.status.replaceAll("_", " ")}
                          </span>
                        </div>

                        <div className="detailList">
                          <p><strong>Phone</strong><span>{job.phone}</span></p>
                          <p><strong>Location</strong><span>{job.location}</span></p>
                          <p><strong>Submitted</strong><span>{new Date(job.created_at).toLocaleString()}</span></p>
                        </div>

                        <div className="descriptionBox">
                          <strong>Customer's problem</strong>
                          <p>{job.description || "No description provided."}</p>
                        </div>

                        <label>Assign an approved technician</label>
                        <select
                          value={job.assigned_technician_id ?? ""}
                          onChange={(e) => assignTechnician(job.id, e.target.value)}
                        >
                          <option value="">No technician assigned</option>
                          {technicians
                            .filter((tech) => tech.status.toLowerCase() === "approved")
                            .map((tech) => (
                              <option key={tech.id} value={tech.id}>
                                {tech.full_name} - {tech.service_category}
                              </option>
                            ))}
                        </select>

                        <label>Update job status</label>
                        <select
                          value={job.status}
                          onChange={(e) => updateJobStatus(job.id, e.target.value)}
                        >
                          <option value="pending">Pending</option>
                          <option value="assigned">Assigned</option>
                          <option value="in_progress">In Progress</option>
                          <option value="completed">Completed</option>
                          <option value="cancelled">Cancelled</option>
                        </select>
                      </article>
                    ))}
                  </div>
                )}
              </section>

              <section id="withdrawals" className="dashboardSection">
                <div className="sectionHeading">
                  <div>
                    <span className="sectionEyebrow">FINANCIAL OPERATIONS</span>
                    <h2>Technician Withdrawals</h2>
                    <p>Review requests and record bank transfers only after payment has been verified.</p>
                  </div>
                  <button className="refreshButton" onClick={loadWithdrawals}>Γå╗ Refresh</button>
                </div>

                <div className="miniStats">
                  <div><strong>{withdrawals.length}</strong><span>Total requests</span></div>
                  <div><strong>{pendingWithdrawals}</strong><span>Pending</span></div>
                  <div><strong>{paidWithdrawals}</strong><span>Paid</span></div>
                </div>

                {withdrawals.length === 0 ? (
                  <div className="emptyState">
                    <span>Γéª</span>
                    <h3>No withdrawal requests found</h3>
                    <p>Technician withdrawal requests will appear here.</p>
                  </div>
                ) : (
                  <div className="recordsGrid">
                    {withdrawals.map((withdrawal) => {
                      const status = withdrawal.status.toLowerCase();
                      const isRevealed = revealedWithdrawalIds.has(withdrawal.id);
                      const bankDetails = revealedBankDetails[withdrawal.id];
                      const canReject = status === "pending" || status === "approved";

                      return (
                        <article className="recordCard withdrawalCard" key={withdrawal.id}>
                          <div className="recordTop">
                            <div className="personAvatar moneyAvatar">Γéª</div>
                            <div className="recordPerson">
                              <h3>{withdrawal.technician_name}</h3>
                              <span>{withdrawal.technician_phone}</span>
                            </div>
                            <span className={`statusBadge ${status}`}>{status}</span>
                          </div>

                          <div className="withdrawalAmount">
                            <span>Requested amount</span>
                            <strong>{formatAmount(withdrawal.amount, withdrawal.currency)}</strong>
                          </div>

                          <div className="detailList">
                            <p><strong>Method</strong><span>{withdrawal.withdrawal_method}</span></p>
                            <p><strong>Destination</strong><span>{maskDestination(withdrawal.destination)}</span></p>
                            <p><strong>Requested</strong><span>{new Date(withdrawal.created_at).toLocaleString()}</span></p>
                          </div>

                          {bankDetails && isRevealed && (
                            <div className="revealedBankDetails">
                              <strong>Verified destination details</strong>
                              <p><b>Bank:</b> {bankDetails.bank_name}</p>
                              <p><b>Account name:</b> {bankDetails.account_name}</p>
                              <p><b>Account number:</b> {bankDetails.account_number}</p>
                            </div>
                          )}

                          <button
                            type="button"
                            className="secondaryButton revealButton"
                            disabled={withdrawalActionId === withdrawal.id}
                            onClick={() => toggleWithdrawalDetails(withdrawal.id)}
                          >
                            {isRevealed ? "Hide account number" : "Reveal account number"}
                          </button>

                          <WithdrawalTimeline
                            status={withdrawal.status}
                            createdAt={withdrawal.created_at}
                            processedAt={withdrawal.processed_at}
                            adminNote={withdrawal.admin_note}
                          />

                          {withdrawal.admin_note && (
                            <div className="adminNote">
                              <strong>Admin note</strong>
                              <p>{withdrawal.admin_note}</p>
                            </div>
                          )}

                          {withdrawal.transaction_reference && (
                            <p className="referenceText">
                              <strong>Transfer reference:</strong>{" "}
                              {withdrawal.transaction_reference}
                            </p>
                          )}

                          {canReject && (
                            <div className="formPanel rejectionPanel">
                              <label>Rejection reason (required before rejecting)</label>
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
                            <div className="buttonRow">
                              <button
                                className="primaryButton"
                                disabled={withdrawalActionId === withdrawal.id}
                                onClick={() => runWithdrawalAction(withdrawal.id, "approve")}
                              >
                                {withdrawalActionId === withdrawal.id ? "Please wait..." : "Approve"}
                              </button>
                              <button
                                className="dangerButton"
                                disabled={withdrawalActionId === withdrawal.id}
                                onClick={() => runWithdrawalAction(withdrawal.id, "reject")}
                              >
                                Reject
                              </button>
                            </div>
                          )}

                          {status === "approved" && (
                            <div className="buttonRow">
                              <button
                                className="primaryButton"
                                disabled={withdrawalActionId === withdrawal.id}
                                onClick={() => runWithdrawalAction(withdrawal.id, "processing")}
                              >
                                Start Processing
                              </button>
                              <button
                                className="dangerButton"
                                disabled={withdrawalActionId === withdrawal.id}
                                onClick={() => runWithdrawalAction(withdrawal.id, "reject")}
                              >
                                Reject
                              </button>
                            </div>
                          )}

                          {status === "processing" && (
                            <div className="formPanel">
                              <label>Verified bank transfer reference</label>
                              <input
                                type="text"
                                value={transferReferences[withdrawal.id] ?? ""}
                                onChange={(e) =>
                                  setTransferReferences((current) => ({
                                    ...current,
                                    [withdrawal.id]: e.target.value,
                                  }))
                                }
                                placeholder="Enter bank transfer reference"
                              />
                              <button
                                className="primaryButton fullButton"
                                disabled={withdrawalActionId === withdrawal.id}
                                onClick={() => runWithdrawalAction(withdrawal.id, "paid")}
                              >
                                Record Payment as Paid
                              </button>
                            </div>
                          )}

                          {status === "paid" && (
                            <div className="finalNotice paidNotice">Γ£ô Payment recorded as paid.</div>
                          )}

                          {status === "rejected" && (
                            <div className="finalNotice rejectedNotice">This withdrawal was rejected.</div>
                          )}

                          {status === "failed" && (
                            <div className="finalNotice rejectedNotice">This withdrawal payment failed.</div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>

              <footer className="dashboardFooter">
                <strong>AbujaFix Admin</strong>
                <span>Manage your marketplace with confidence.</span>
              </footer>
            </div>
          </section>
        </div>
      )}

      {message && (
        <div className="toastMessage" role="status">
          <span>ΓùÅ</span>
          {message}
          <button type="button" onClick={() => setMessage("")}>├ù</button>
        </div>
      )}

      <style jsx>{`
        * { box-sizing: border-box; }

        .adminPage {
          min-height: 100vh;
          background: #f3f6fb;
          color: #142b49;
          font-family: Arial, Helvetica, sans-serif;
        }

        .loginShell {
          min-height: 100vh;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          padding: 28px 18px;
          background: radial-gradient(circle at top right, #e7eef8, transparent 45%), #f3f6fb;
        }

        .backHome {
          width: min(100%, 440px);
          margin-bottom: 18px;
          color: #e87520;
          font-size: 14px;
          font-weight: 800;
          text-decoration: none;
        }

        .loginCard {
          width: min(100%, 440px);
          padding: 38px;
          border: 1px solid #e5eaf1;
          border-radius: 24px;
          background: white;
          box-shadow: 0 18px 55px rgba(16, 42, 76, .09);
        }

        .brandMark {
          display: grid;
          place-items: center;
          width: 60px;
          height: 60px;
          margin-bottom: 22px;
          border-radius: 18px;
          background: #e87520;
          color: white;
          font-size: 22px;
          font-weight: 900;
          box-shadow: 0 8px 20px rgba(232, 117, 32, .2);
        }

        .eyebrow, .sectionEyebrow, .topbarEyebrow, .bannerEyebrow {
          color: #e87520;
          font-size: 10px;
          font-weight: 900;
          letter-spacing: 1.5px;
        }

        .loginCard h1 {
          margin: 9px 0;
          color: #102a4c;
          font-size: 30px;
          letter-spacing: -1px;
        }

        .loginDescription {
          margin: 0 0 26px;
          color: #64748b;
          font-size: 14px;
          line-height: 1.7;
        }

        label {
          display: block;
          margin: 17px 0 8px;
          color: #344b67;
          font-size: 12px;
          font-weight: 800;
        }

        input, select, textarea {
          width: 100%;
          min-width: 0;
          padding: 13px 14px;
          border: 1px solid #dce4ef;
          border-radius: 10px;
          outline: none;
          background: white;
          color: #142b49;
          font: inherit;
          font-size: 13px;
        }

        input:focus, select:focus, textarea:focus {
          border-color: #e87520;
          box-shadow: 0 0 0 3px rgba(232, 117, 32, .12);
        }

        textarea { resize: vertical; line-height: 1.5; }

        button {
          min-height: 42px;
          padding: 11px 16px;
          border: 0;
          border-radius: 9px;
          font: inherit;
          font-size: 12px;
          font-weight: 800;
          cursor: pointer;
          transition: .2s ease;
        }

        button:disabled { opacity: .55; cursor: not-allowed; }

        .primaryButton {
          background: #e87520;
          color: white;
        }

        .primaryButton:hover:not(:disabled) {
          background: #cf5f12;
          transform: translateY(-1px);
        }

        .dangerButton {
          background: #fff0f0;
          color: #c43131;
          border: 1px solid #ffd6d6;
        }

        .dangerButton:hover:not(:disabled) {
          background: #ffe1e1;
        }

        .loginButton { width: 100%; margin-top: 24px; min-height: 49px; }

        .secureNotice {
          display: flex;
          gap: 10px;
          align-items: center;
          margin-top: 24px;
          padding: 13px;
          border-radius: 10px;
          background: #f5f8fc;
          color: #64748b;
          font-size: 11px;
          line-height: 1.5;
        }

        .dashboardLayout {
          min-height: 100vh;
          display: grid;
          grid-template-columns: 245px minmax(0, 1fr);
        }

        .sidebar {
          position: sticky;
          top: 0;
          display: flex;
          height: 100vh;
          flex-direction: column;
          padding: 27px 18px;
          background: #102a4c;
          color: white;
        }

        .brand {
          display: flex;
          align-items: center;
          gap: 11px;
          padding: 0 7px 30px;
          color: white;
          text-decoration: none;
        }

        .brandIcon {
          display: grid;
          width: 43px;
          height: 43px;
          place-items: center;
          border-radius: 13px;
          background: #e87520;
          color: white;
          font-weight: 900;
          font-size: 16px;
        }

        .brand strong, .brand small { display: block; }
        .brand strong { font-size: 18px; letter-spacing: -.4px; }
        .brand small { margin-top: 4px; color: #aabbd0; font-size: 9px; letter-spacing: 1.4px; }

        .sideLabel {
          padding: 12px 10px;
          color: #8399b4;
          font-size: 9px;
          font-weight: 900;
          letter-spacing: 1.6px;
        }

        .sideNav { display: grid; gap: 7px; }

        .sideNav a {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 13px 12px;
          border-radius: 9px;
          color: #d3deeb;
          font-size: 12px;
          font-weight: 700;
          text-decoration: none;
          transition: .2s;
        }

        .sideNav a span {
          display: grid;
          width: 23px;
          height: 23px;
          place-items: center;
          border-radius: 6px;
          background: rgba(255,255,255,.09);
          font-size: 14px;
        }

        .sideNav a:hover, .sideNav a.active {
          background: #1c426d;
          color: white;
        }

        .sideNav a.active { box-shadow: inset 3px 0 #e87520; }

        .sidebarBottom { margin-top: auto; }

        .adminIdentity {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 16px 7px;
          border-top: 1px solid rgba(255,255,255,.12);
        }

        .adminAvatar {
          display: grid;
          width: 34px;
          height: 34px;
          place-items: center;
          border-radius: 50%;
          background: #e87520;
          color: white;
          font-weight: 900;
        }

        .adminIdentity strong, .adminIdentity small { display: block; }
        .adminIdentity strong { font-size: 11px; }
        .adminIdentity small { margin-top: 4px; color: #9eb1c9; font-size: 10px; }

        .logoutButton {
          width: 100%;
          background: rgba(255,255,255,.1);
          color: white;
        }

        .logoutButton:hover { background: rgba(255,255,255,.18); }

        .websiteLink {
          display: block;
          margin-top: 18px;
          color: #aabbd0;
          font-size: 11px;
          text-align: center;
          text-decoration: none;
        }

        .mainArea { min-width: 0; }

        .topbar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 15px;
          padding: 23px 34px;
          border-bottom: 1px solid #e6ebf2;
          background: white;
        }

        .topbarEyebrow { color: #8998aa; font-size: 9px; }

        .topbar h1 {
          margin: 5px 0 0;
          color: #102a4c;
          font-size: 24px;
          letter-spacing: -.7px;
        }

        .topbarRight { display: flex; align-items: center; gap: 14px; }

        .adminOnline {
          display: flex;
          align-items: center;
          gap: 7px;
          color: #64748b;
          font-size: 11px;
          font-weight: 700;
        }

        .adminOnline i {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: #16a34a;
        }

        .mobileLogout { display: none; background: #102a4c; color: white; }

        .content {
          width: min(100%, 1450px);
          margin: 0 auto;
          padding: 28px 34px 45px;
        }

        .welcomeBanner {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 20px;
          overflow: hidden;
          padding: 29px 32px;
          border-radius: 18px;
          background: linear-gradient(115deg, #102a4c, #1c426d);
          color: white;
        }

        .bannerEyebrow { color: #ffad6e; }
        .welcomeBanner h2 { margin: 9px 0; color: white; font-size: 25px; letter-spacing: -.6px; }
        .welcomeBanner p { max-width: 590px; margin: 0; color: #d4dfed; font-size: 13px; line-height: 1.7; }

        .bannerSymbol {
          display: grid;
          width: 85px;
          height: 85px;
          min-width: 85px;
          place-items: center;
          border: 1px solid rgba(255,255,255,.2);
          border-radius: 25px;
          background: rgba(255,255,255,.08);
          color: #ffad6e;
          font-size: 26px;
          font-weight: 900;
          transform: rotate(8deg);
        }

        .sectionHeading {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          margin: 32px 0 17px;
        }

        .sectionHeading h2 {
          margin: 5px 0 0;
          color: #102a4c;
          font-size: 20px;
          letter-spacing: -.4px;
        }

        .sectionHeading p {
          margin: 6px 0 0;
          color: #7b899a;
          font-size: 12px;
          line-height: 1.5;
        }

        .sectionEyebrow { color: #e87520; font-size: 9px; }

        .refreshButton, .secondaryButton {
          background: #edf2f8;
          color: #294563;
        }

        .refreshButton:hover, .secondaryButton:hover {
          background: #dfe8f2;
        }

        .statsGrid {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 14px;
        }

        .statCard {
          padding: 19px;
          border: 1px solid #e6ebf2;
          border-radius: 14px;
          background: white;
          box-shadow: 0 4px 14px rgba(16,42,76,.025);
        }

        .statIcon {
          display: grid;
          width: 35px;
          height: 35px;
          margin-bottom: 14px;
          place-items: center;
          border-radius: 10px;
          font-size: 17px;
          font-weight: 900;
        }

        .statIcon.orange { background: #fff0e4; color: #df6b19; }
        .statIcon.blue { background: #eaf2ff; color: #3973c5; }
        .statIcon.purple { background: #f2edff; color: #7857c5; }
        .statIcon.green { background: #e8f8ee; color: #168348; }

        .statCard span, .statCard strong, .statCard small { display: block; }
        .statCard span { color: #64748b; font-size: 11px; font-weight: 700; }
        .statCard strong { margin-top: 7px; color: #102a4c; font-size: 28px; letter-spacing: -.7px; }
        .statCard small { margin-top: 5px; color: #9aa6b5; font-size: 10px; }

        .dashboardSection { padding-top: 5px; scroll-margin-top: 20px; }

        .countPill {
          padding: 8px 11px;
          border-radius: 20px;
          background: #fff0e4;
          color: #bd5410;
          font-size: 10px;
          font-weight: 850;
          white-space: nowrap;
        }

        .miniStats {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 10px;
          margin: 16px 0;
        }

        .miniStats div {
          padding: 14px 16px;
          border: 1px solid #e6ebf2;
          border-radius: 11px;
          background: white;
        }

        .miniStats strong, .miniStats span { display: block; }
        .miniStats strong { color: #102a4c; font-size: 21px; }
        .miniStats span { margin-top: 4px; color: #8290a1; font-size: 10px; font-weight: 700; }

        .jobMiniStats { grid-template-columns: repeat(6, minmax(0, 1fr)); }

        .recordsGrid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 15px;
        }

        .recordCard {
          min-width: 0;
          padding: 19px;
          border: 1px solid #e3eaf3;
          border-radius: 14px;
          background: white;
          box-shadow: 0 4px 14px rgba(16,42,76,.025);
        }

        .recordTop {
          display: flex;
          align-items: center;
          gap: 11px;
          margin-bottom: 16px;
        }

        .personAvatar {
          display: grid;
          width: 42px;
          height: 42px;
          min-width: 42px;
          place-items: center;
          border-radius: 12px;
          background: #fff0e4;
          color: #d96516;
          font-size: 16px;
          font-weight: 900;
        }

        .jobAvatar { background: #eaf2ff; color: #3973c5; }
        .moneyAvatar { background: #e8f8ee; color: #168348; }

        .recordPerson { min-width: 0; flex: 1; }
        .recordPerson h3 { overflow-wrap: anywhere; margin: 0; color: #102a4c; font-size: 13px; }
        .recordPerson span { display: block; margin-top: 4px; color: #8290a1; font-size: 10px; }

        .statusBadge {
          padding: 6px 9px;
          border-radius: 20px;
          background: #edf2f8;
          color: #52657b;
          font-size: 9px;
          font-weight: 900;
          text-transform: uppercase;
          white-space: nowrap;
        }

        .statusBadge.pending { background: #fff3dc; color: #a76a0b; }
        .statusBadge.approved, .statusBadge.paid, .statusBadge.completed { background: #e7f8ed; color: #16723d; }
        .statusBadge.rejected, .statusBadge.cancelled, .statusBadge.failed { background: #fff0f0; color: #bf3030; }
        .statusBadge.assigned, .statusBadge.processing, .statusBadge.in_progress { background: #eaf2ff; color: #326bb4; }

        .detailList {
          display: grid;
          gap: 9px;
          padding: 13px 0;
          border-top: 1px solid #edf1f5;
          border-bottom: 1px solid #edf1f5;
        }

        .detailList p {
          display: flex;
          justify-content: space-between;
          gap: 12px;
          margin: 0;
          font-size: 11px;
        }

        .detailList strong { color: #68798d; font-weight: 700; }
        .detailList span { color: #243d5b; text-align: right; overflow-wrap: anywhere; }

        .descriptionBox {
          margin-top: 13px;
          padding: 12px;
          border-radius: 9px;
          background: #f7f9fc;
        }

        .descriptionBox strong { color: #344b67; font-size: 10px; }
        .descriptionBox p { margin: 5px 0 0; color: #68798d; font-size: 11px; line-height: 1.6; }

        .buttonRow { display: flex; gap: 9px; margin-top: 15px; }
        .buttonRow button { flex: 1; }

        .emptyState {
          padding: 42px 20px;
          border: 1px dashed #d7e0eb;
          border-radius: 14px;
          background: white;
          text-align: center;
        }

        .emptyState > span { color: #e87520; font-size: 28px; }
        .emptyState h3 { margin: 10px 0 5px; color: #102a4c; font-size: 14px; }
        .emptyState p { margin: 0; color: #8290a1; font-size: 11px; }

        .withdrawalAmount {
          margin: 12px 0;
          padding: 15px;
          border-radius: 11px;
          background: #f0f8f3;
        }

        .withdrawalAmount span, .withdrawalAmount strong { display: block; }
        .withdrawalAmount span { color: #63816d; font-size: 10px; font-weight: 700; }
        .withdrawalAmount strong { margin-top: 5px; color: #16723d; font-size: 22px; }

        .revealedBankDetails {
          margin-top: 13px;
          padding: 14px;
          border: 1px solid #f4c48e;
          border-radius: 10px;
          background: #fff9f1;
          overflow-wrap: anywhere;
        }

        .revealedBankDetails > strong { color: #9a4a0b; font-size: 11px; }
        .revealedBankDetails p { margin: 8px 0 0; color: #344b67; font-size: 11px; }

        .revealButton { width: 100%; margin-top: 12px; }

        .timeline {
          margin-top: 16px;
          padding: 15px;
          border: 1px solid #e3eaf3;
          border-radius: 11px;
          background: #f8fafd;
        }

        .timeline h4 { margin: 0 0 17px; color: #102a4c; font-size: 12px; }

        .timelineStep { position: relative; display: flex; gap: 11px; padding-bottom: 17px; }
        .timelineStep:last-child { padding-bottom: 0; }

        .timelineStep:not(:last-child)::before {
          position: absolute;
          top: 27px;
          bottom: 0;
          left: 12px;
          border-left: 2px solid #d6e0ed;
          content: "";
        }

        .timelineMarker {
          z-index: 1;
          display: grid;
          width: 26px;
          height: 26px;
          min-width: 26px;
          place-items: center;
          border-radius: 50%;
          background: #e2e8f0;
          color: #475569;
          font-size: 11px;
          font-weight: 800;
        }

        .timelineMarker.done { background: #dcfce7; color: #166534; }
        .timelineContent { min-width: 0; padding-top: 4px; }
        .timelineContent strong { color: #344b67; font-size: 11px; }
        .timelineContent p { margin: 5px 0; color: #64748b; font-size: 10px; }
        .currentLabel { display: inline-block; margin-top: 5px; padding: 4px 7px; border-radius: 20px; background: #fff0df; color: #bd5410; font-size: 9px; font-weight: 900; }

        .rejectionReason {
          margin-top: 8px;
          padding: 10px;
          border-radius: 8px;
          background: #fff1f2;
          color: #991b1b;
          font-size: 10px;
        }

        .rejectionReason p { margin-bottom: 0; color: #991b1b; }

        .formPanel {
          margin-top: 15px;
          padding: 14px;
          border: 1px solid #e3eaf3;
          border-radius: 10px;
          background: #f8fafd;
        }

        .formPanel label { margin-top: 0; }
        .formPanel .primaryButton { margin-top: 12px; }
        .fullButton { width: 100%; }

        .rejectionPanel { border-color: #fecaca; background: #fff7f7; }
        .rejectionPanel label { color: #a33a3a; }

        .adminNote {
          margin-top: 12px;
          padding: 12px;
          border-left: 3px solid #e87520;
          border-radius: 7px;
          background: #fff8f1;
          font-size: 11px;
        }

        .adminNote p { margin: 6px 0 0; color: #64748b; }
        .referenceText { color: #64748b; font-size: 11px; overflow-wrap: anywhere; }
        .paidNotice, .rejectedNotice { margin-top: 13px; padding: 12px; border-radius: 9px; font-size: 11px; font-weight: 800; }
        .paidNotice { background: #e7f8ed; color: #16723d; }
        .rejectedNotice { background: #fff0f0; color: #bf3030; }

        .dashboardFooter {
          display: flex;
          justify-content: space-between;
          gap: 12px;
          margin-top: 40px;
          padding-top: 18px;
          border-top: 1px solid #e2e8f0;
          color: #8290a1;
          font-size: 10px;
        }

        .dashboardFooter strong { color: #344b67; }

        .toastMessage {
          position: fixed;
          right: 22px;
          bottom: 22px;
          z-index: 20;
          display: flex;
          align-items: center;
          gap: 10px;
          max-width: min(500px, calc(100vw - 30px));
          padding: 14px 16px;
          border: 1px solid #f4c48e;
          border-radius: 12px;
          background: white;
          color: #75400f;
          box-shadow: 0 10px 35px rgba(16,42,76,.15);
          font-size: 12px;
          font-weight: 700;
          overflow-wrap: anywhere;
        }

        .toastMessage > span { color: #e87520; }
        .toastMessage button { min-height: 24px; padding: 0 5px; background: transparent; color: #64748b; font-size: 20px; }

        @media (max-width: 1100px) {
          .statsGrid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .jobMiniStats { grid-template-columns: repeat(3, minmax(0, 1fr)); }
        }

        @media (max-width: 850px) {
          .dashboardLayout { grid-template-columns: 1fr; }
          .sidebar { position: relative; height: auto; padding: 15px 18px; }
          .brand { padding-bottom: 13px; }
          .sideLabel, .sidebarBottom { display: none; }
          .sideNav { display: flex; overflow-x: auto; padding-bottom: 3px; }
          .sideNav a { flex: 0 0 auto; padding: 10px 12px; }
          .topbar { padding: 19px 22px; }
          .content { padding: 22px; }
        }

        @media (max-width: 600px) {
          .loginCard { padding: 27px 21px; }
          .topbar { align-items: flex-start; padding: 17px 15px; }
          .topbar h1 { font-size: 20px; }
          .adminOnline { display: none; }
          .mobileLogout { display: block; }
          .content { padding: 15px 12px 30px; }
          .welcomeBanner { padding: 22px 19px; }
          .welcomeBanner h2 { font-size: 21px; }
          .welcomeBanner p { font-size: 11px; }
          .bannerSymbol { width: 55px; height: 55px; min-width: 55px; border-radius: 16px; font-size: 18px; }
          .sectionHeading { align-items: flex-start; flex-direction: column; }
          .sectionHeading h2 { font-size: 18px; }
          .statsGrid { gap: 9px; }
          .statCard { padding: 14px; }
          .statCard strong { font-size: 24px; }
          .miniStats { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 7px; }
          .miniStats div { padding: 11px 9px; }
          .miniStats strong { font-size: 18px; }
          .miniStats span { font-size: 9px; }
          .jobMiniStats { grid-template-columns: repeat(3, minmax(0, 1fr)); }
          .recordsGrid { grid-template-columns: 1fr; }
          .recordCard { padding: 15px; }
          .recordTop { flex-wrap: wrap; }
          .statusBadge { margin-left: auto; }
          .dashboardFooter { flex-direction: column; }
          .toastMessage { right: 10px; bottom: 10px; }
        }

        @media (max-width: 360px) {
          .statsGrid { grid-template-columns: 1fr; }
          .miniStats, .jobMiniStats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .bannerSymbol { display: none; }
        }
        .notificationWrapper {
          position: relative;
          display: flex;
          align-items: center;
        }

        .notificationBell {
          position: relative;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 42px;
          height: 42px;
          padding: 0;
          border: 1px solid #dbe4ef;
          border-radius: 12px;
          background: #ffffff;
          color: #17365d;
          font-size: 19px;
          cursor: pointer;
          box-shadow: 0 2px 8px rgba(15, 35, 65, 0.06);
        }

        .notificationBadge {
          position: absolute;
          top: -7px;
          right: -7px;
          min-width: 19px;
          height: 19px;
          padding: 0 4px;
          border-radius: 999px;
          background: #dc3545;
          color: #ffffff;
          font-size: 11px;
          font-weight: 700;
          line-height: 19px;
          text-align: center;
        }

        .notificationPanel {
          position: absolute;
          z-index: 100;
          top: calc(100% + 12px);
          right: 0;
          width: min(370px, calc(100vw - 32px));
          max-height: 430px;
          overflow-y: auto;
          border: 1px solid #e2e8f0;
          border-radius: 16px;
          background: #ffffff;
          color: #17365d;
          box-shadow: 0 18px 45px rgba(15, 35, 65, 0.18);
        }

        .notificationPanelHeader {
          position: sticky;
          top: 0;
          z-index: 1;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding: 14px 16px;
          border-bottom: 1px solid #e8edf4;
          background: #ffffff;
        }

        .notificationClose {
          padding: 7px 10px;
          border: 0;
          border-radius: 8px;
          background: #edf2f7;
          color: #334155;
          font-size: 12px;
          cursor: pointer;
        }

        .notificationList {
          display: grid;
        }

        .notificationItem {
          display: grid;
          gap: 5px;
          width: 100%;
          padding: 14px 16px;
          border: 0;
          border-bottom: 1px solid #edf1f6;
          border-radius: 0;
          background: #ffffff;
          color: #17365d;
          text-align: left;
          white-space: normal;
          cursor: pointer;
        }

        .notificationItem.unread {
          background: #f0f6ff;
        }

        .notificationTitle {
          font-size: 13px;
          font-weight: 750;
        }

        .notificationMessage {
          color: #475569;
          font-size: 12px;
          line-height: 1.5;
          font-weight: 400;
        }

        .notificationDate {
          color: #8290a3;
          font-size: 10px;
          font-weight: 400;
        }

        .emptyNotifications {
          margin: 0;
          padding: 18px 16px;
          color: #64748b;
          font-size: 13px;
        }

        @media (max-width: 520px) {
          .notificationPanel {
            right: -48px;
          }
        }
      `}
</style>
    </main>
  );
}
