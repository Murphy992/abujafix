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
    setNotifications([]);
    setNotificationsOpen(false);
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

              <div className="adminHeaderActions">
                <div className="notificationWrapper">
                  <button
                    type="button"
                    className="notificationBell"
                    aria-label={`Notifications${unreadNotificationCount > 0 ? `, ${unreadNotificationCount} unread` : ""}`}
                    aria-expanded={notificationsOpen}
                    onClick={() => setNotificationsOpen((open) => !open)}
                  >
                    <span aria-hidden="true">🔔</span>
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

                <button className="logout" onClick={handleLogout}>
                  Sign Out
                </button>
              </div>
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

        .adminHeaderActions {
          display: flex;
          align-items: center;
          gap: 12px;
        }

        .notificationWrapper {
          position: relative;
        }

        .notificationBell {
          position: relative;
          width: 46px;
          height: 46px;
          padding: 0;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          background: #edf4fc;
          color: #12345a;
          font-size: 20px;
          border: 1px solid #d5deea;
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
          color: white;
          font-size: 11px;
          line-height: 19px;
          text-align: center;
        }

        .notificationPanel {
          position: absolute;
          z-index: 20;
          top: calc(100% + 10px);
          right: 0;
          width: min(360px, calc(100vw - 48px));
          max-height: 420px;
          overflow-y: auto;
          background: white;
          border: 1px solid #d5deea;
          border-radius: 12px;
          box-shadow: 0 12px 30px rgba(18, 52, 90, .16);
          color: #12345a;
        }

        .notificationPanelHeader {
          position: sticky;
          top: 0;
          z-index: 1;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
          padding: 13px 15px;
          background: white;
          border-bottom: 1px solid #e2e8f0;
        }

        .notificationClose {
          padding: 6px 9px;
          background: #64748b;
          font-size: 12px;
        }

        .notificationList {
          display: grid;
        }

        .notificationItem {
          display: grid;
          gap: 5px;
          width: 100%;
          padding: 13px 15px;
          text-align: left;
          border-radius: 0;
          border-bottom: 1px solid #edf2f7;
          background: white;
          color: #12345a;
          white-space: normal;
        }

        .notificationItem.unread {
          background: #eff6ff;
        }

        .notificationTitle {
          font-weight: 700;
        }

        .notificationMessage {
          font-size: 13px;
          line-height: 1.45;
          font-weight: 400;
        }

        .notificationDate {
          color: #64748b;
          font-size: 11px;
          font-weight: 400;
        }

        .emptyNotifications {
          padding: 15px;
          margin: 0;
          color: #64748b;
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
          overflow-wrap: anywhere;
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

        .withdrawalTimeline {
          margin-top: 20px;
          padding: 18px;
          background: #f8fafc;
          border: 1px solid #dce5ef;
          border-radius: 12px;
        }

        .withdrawalTimeline h4 {
          margin: 0 0 18px;
          font-size: 16px;
          color: #12345a;
        }

        .timelineStep {
          display: flex;
          gap: 13px;
          position: relative;
          padding-bottom: 20px;
        }

        .timelineStep:last-child {
          padding-bottom: 0;
        }

        .timelineStep:not(:last-child)::before {
          content: "";
          position: absolute;
          left: 14px;
          top: 30px;
          bottom: 0;
          border-left: 2px solid #cbd5e1;
        }

        .timelineMarker {
          width: 30px;
          height: 30px;
          min-width: 30px;
          border-radius: 50%;
          background: #e2e8f0;
          color: #475569;
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: bold;
          font-size: 13px;
          z-index: 1;
        }

        .timelineDone {
          background: #dcfce7;
          color: #166534;
        }

        .timelineContent {
          padding-top: 5px;
          min-width: 0;
        }

        .timelineContent strong {
          font-size: 14px;
        }

        .timelineContent p {
          color: #64748b;
          font-size: 12px;
          margin: 5px 0;
        }

        .timelineCurrent {
          display: inline-block;
          margin-top: 5px;
          color: #1264c0;
          font-size: 11px;
          font-weight: bold;
        }

        .timelineRejection {
          padding: 12px;
          background: #fff1f2;
          color: #991b1b;
          border-radius: 8px;
          margin-top: 8px;
        }

        .timelineRejection p {
          margin-bottom: 0;
          color: #991b1b;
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
