
"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../supabase";

type Job = {
  id: string;
  customer_name: string;
  service_category: string;
  location: string;
  description: string | null;
  status: string;
  created_at: string;
  quoted_amount: number | null;
  quote_accepted_at: string | null;
  quote_status: string;
  payment_status: string;
};

type CustomerProfile = {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  avatar_path: string | null;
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

export default function CustomerDashboard() {
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);

  const [loading, setLoading] = useState(true);
  const [notifications, setNotifications] = useState<Notification[]>([]);
const [notificationsOpen, setNotificationsOpen] = useState(false);
const unreadNotifications = notifications.filter(
  (notification) => !notification.is_read
).length;
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [payingJobId, setPayingJobId] = useState<string | null>(null);
  const [respondingJobId, setRespondingJobId] = useState<string | null>(null);
  const [profile, setProfile] = useState<CustomerProfile | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [avatarUrl, setAvatarUrl] = useState("");
  const [editOpen, setEditOpen] = useState(false);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let active = true;
    let notificationTimer: ReturnType<typeof setInterval> | undefined;
async function loadNotifications(userId: string) {
  const { data, error } = await supabase
    .from("notifications")
    .select("id, title, message, type, is_read, created_at, related_job_id")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(20);

  if (!active) return;

  if (error) {
    console.error("Notification loading error:", error);
  } else {
    setNotifications((data || []) as Notification[]);
  }
}
    async function loadDashboard() {
      setLoading(true);
      setError("");

      const { data: authData, error: authError } =
        await supabase.auth.getUser();

      if (authError || !authData.user) {
        router.replace("/customer-login");
        return;
      }

      const user = authData.user;

await loadNotifications(user.id);

if (active && !notificationTimer) {
  notificationTimer = setInterval(() => {
    void loadNotifications(user.id);
  }, 30000);
}

      const params = new URLSearchParams(window.location.search);
      const paymentReference =
        params.get("reference") || params.get("trxref");

      if (paymentReference) {
        try {
          const response = await fetch("/api/payments/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ reference: paymentReference }),
          });

          const result = await response.json();

          if (active) {
            if (response.ok && result.status === "success") {
              setSuccess("Your payment has been confirmed successfully.");
              window.history.replaceState({}, "", "/customer-dashboard");
            } else {
              setError(
                result.error ||
                  "We could not confirm your payment yet. Please refresh this page or contact support."
              );
            }
          }
        } catch {
          if (active) {
            setError(
              "Payment verification could not be completed. Please refresh this page to try again."
            );
          }
        }
      }

      let { data: profileData, error: profileError } = await supabase
        .from("customer_profiles")
        .select("id, full_name, email, phone, avatar_path")
        .eq("id", user.id)
        .maybeSingle();

      if (!profileData && !profileError) {
        const newProfile = {
          id: user.id,
          full_name: String(
            user.user_metadata?.full_name || "AbujaFix Customer"
          ),
          email: user.email || "",
          phone: String(user.user_metadata?.phone || ""),
        };

        const { data: createdProfile, error: createError } = await supabase
          .from("customer_profiles")
          .upsert(newProfile)
          .select("id, full_name, email, phone, avatar_path")
          .single();

        profileData = createdProfile;
        profileError = createError;
      }

      if (profileError) {
        if (active) setError("Unable to load your profile. Please refresh.");
      } else if (profileData && active) {
        const customerProfile = profileData as CustomerProfile;
        setProfile(customerProfile);
        setFullName(customerProfile.full_name || "");
        setPhone(customerProfile.phone || "");

        if (customerProfile.avatar_path) {
          const { data: signedData } = await supabase.storage
            .from("customer-avatars")
            .createSignedUrl(customerProfile.avatar_path, 3600);

          if (active) setAvatarUrl(signedData?.signedUrl || "");
        }
      }

      const { data: jobData, error: jobError } = await supabase
        .from("jobs")
        .select(
          "id, customer_name, service_category, location, description, status, created_at, quoted_amount, quote_accepted_at, quote_status, payment_status"
        )
        .eq("customer_id", user.id)
        .order("created_at", { ascending: false });

      if (active) {
        if (jobError) {
          setError(
            "Your profile loaded, but your requests could not be loaded."
          );
        } else {
          setJobs((jobData || []) as Job[]);
        }

        setLoading(false);
      }
    }

    loadDashboard();

return () => {
  active = false;

  if (notificationTimer) {
    clearInterval(notificationTimer);
  }
};
  }, [router]);

  async function markNotificationRead(notificationId: string) {
  const { error: readError } = await supabase.rpc("mark_notification_read", {
    p_notification_id: notificationId,
  });

  if (readError) {
    setError("Could not update this notification. Please try again.");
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

async function handlePayment(jobId: string) {
    if (payingJobId) return;

    setError("");
    setSuccess("");
    setPayingJobId(jobId);

    try {
      const response = await fetch("/api/payments/initialize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId }),
      });

      const result = await response.json();

      if (!response.ok || !result.authorization_url) {
        setError(
          result.error || "We could not start your payment. Please try again."
        );
        setPayingJobId(null);
        return;
      }

      window.location.href = result.authorization_url;
    } catch {
      setError(
        "A connection error occurred. Please refresh the page and check your payment status before trying again."
      );
      setPayingJobId(null);
    }
  }

  async function respondToQuote(
    jobId: string,
    decision: "accepted" | "rejected"
  ) {
    if (respondingJobId) return;

    setRespondingJobId(jobId);
    setError("");
    setSuccess("");

    try {
      const { error: responseError } = await supabase.rpc(
        "respond_to_job_quote",
        {
          p_job_id: jobId,
          p_decision: decision,
        }
      );

      if (responseError) {
        setError(responseError.message);
      } else {
        setJobs((current) =>
          current.map((job) =>
            job.id === jobId
              ? {
                  ...job,
                  quote_status: decision,
                  quote_accepted_at:
                    decision === "accepted"
                      ? new Date().toISOString()
                      : null,
                  payment_status: "unpaid",
                }
              : job
          )
        );

        setSuccess(
          decision === "accepted"
            ? "Quote accepted. You can now pay for this service."
            : "Quote rejected. The technician can submit a revised quote."
        );
      }
    } catch {
      setError("We could not process your quote decision. Please try again.");
    } finally {
      setRespondingJobId(null);
    }
  }

  async function handleSaveProfile() {
    if (!profile) return;

    if (!fullName.trim()) {
      setError("Please enter your full name.");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    const { data, error: updateError } = await supabase
      .from("customer_profiles")
      .update({
        full_name: fullName.trim(),
        phone: phone.trim(),
      })
      .eq("id", profile.id)
      .select("id, full_name, email, phone, avatar_path")
      .single();

    if (updateError) {
      setError("Could not update your profile. Please try again.");
    } else {
      setProfile(data as CustomerProfile);
      setEditOpen(false);
      setSuccess("Your profile has been updated.");
    }

    setSaving(false);
  }

  async function handleAvatarUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file || !profile) return;

    setError("");
    setSuccess("");

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

    if (!allowedTypes.includes(file.type)) {
      setError("Choose a JPG, PNG, or WebP image.");
      event.target.value = "";
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setError("Your photo must be 2 MB or smaller.");
      event.target.value = "";
      return;
    }

    setUploading(true);

    const extension = file.name.split(".").pop()?.toLowerCase() || "jpg";
    const filePath = `${profile.id}/avatar-${Date.now()}.${extension}`;

    const { error: uploadError } = await supabase.storage
      .from("customer-avatars")
      .upload(filePath, file, {
        upsert: true,
        contentType: file.type,
      });

    if (uploadError) {
      setError("Photo upload failed. Please try again.");
      setUploading(false);
      event.target.value = "";
      return;
    }

    const oldPath = profile.avatar_path;

    const { error: updateError } = await supabase
      .from("customer_profiles")
      .update({ avatar_path: filePath })
      .eq("id", profile.id);

    if (updateError) {
      await supabase.storage.from("customer-avatars").remove([filePath]);
      setError("Your photo uploaded, but your profile could not be updated.");
      setUploading(false);
      event.target.value = "";
      return;
    }

    if (oldPath) {
      await supabase.storage.from("customer-avatars").remove([oldPath]);
    }

    const { data: signedData } = await supabase.storage
      .from("customer-avatars")
      .createSignedUrl(filePath, 3600);

    setAvatarUrl(signedData?.signedUrl || "");
    setProfile((current) =>
      current ? { ...current, avatar_path: filePath } : current
    );
    setSuccess("Your profile photo has been updated.");
    setUploading(false);
    event.target.value = "";
  }

  async function handleRemoveAvatar() {
    if (!profile?.avatar_path) return;

    setError("");
    setSuccess("");

    const oldPath = profile.avatar_path;

    const { error: updateError } = await supabase
      .from("customer_profiles")
      .update({ avatar_path: null })
      .eq("id", profile.id);

    if (updateError) {
      setError("Could not remove your profile photo.");
      return;
    }

    await supabase.storage.from("customer-avatars").remove([oldPath]);

    setAvatarUrl("");
    setProfile((current) =>
      current ? { ...current, avatar_path: null } : current
    );
    setSuccess("Your profile photo has been removed.");
  }

  async function handleLogout() {
    await supabase.auth.signOut();
    router.replace("/customer-login");
  }

  async function copyReference(reference: string) {
    try {
      await navigator.clipboard.writeText(reference);
      setSuccess("Tracking reference copied.");
    } catch {
      setError("Unable to copy. Please select the reference manually.");
    }
  }

  function getStatus(status: string) {
    const value = status.toLowerCase();
    if (value === "completed") return "Completed";
    if (value === "in_progress") return "In Progress";
    if (value === "assigned") return "Technician Assigned";
    return "Request Received";
  }

  function getStatusClass(status: string) {
    const value = status.toLowerCase();
    if (value === "completed") return "completed";
    if (value === "in_progress") return "progress";
    if (value === "assigned") return "assigned";
    return "pending";
  }

  function formatNaira(amount: number) {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency: "NGN",
      maximumFractionDigits: 2,
    }).format(amount);
  }

  const activeJobs = jobs.filter(
    (job) => !["completed"].includes(job.status.toLowerCase())
  ).length;

  const completedJobs = jobs.filter(
    (job) => job.status.toLowerCase() === "completed"
  ).length;

  if (loading) {
    return (
      <main className="loading-screen">
        <div className="loader" />
        <strong>AbujaFix</strong>
        <p>Preparing your customer dashboard...</p>
        <style jsx>{`
          .loading-screen {
            min-height: 100vh;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            gap: 12px;
            background: #f3f6fb;
            color: #18365c;
            font-family: Arial, sans-serif;
          }
          .loading-screen strong {
            font-size: 22px;
          }
          .loading-screen p {
            color: #7b8ba2;
            font-size: 13px;
          }
          .loader {
            width: 42px;
            height: 42px;
            border: 4px solid #dce6f2;
            border-top-color: #f28c28;
            border-radius: 50%;
            animation: spin 0.8s linear infinite;
          }
          @keyframes spin {
            to { transform: rotate(360deg); }
          }
        `}</style>
      </main>
    );
  }

  return (
    <main className="dashboard">
      <aside className="sidebar">
        <a href="/" className="brand">
          <span className="brand-mark">A</span>
          <span className="brand-copy">
            <strong>AbujaFix</strong>
            <small>CUSTOMER PORTAL</small>
          </span>
        </a>

        <div className="side-label">WORKSPACE</div>

        <nav className="navigation">
          <a href="/customer-dashboard" className="side-link selected">
            <span className="nav-icon">⌂</span>
            Overview
          </a>
          <a href="/request-service" className="side-link">
            <span className="nav-icon">＋</span>
            Request a Service
          </a>
          <a href="/track-job" className="side-link">
            <span className="nav-icon">◎</span>
            Track a Request
          </a>
          <a href="/technicians" className="side-link">
            <span className="nav-icon">♙</span>
            Find Technicians
          </a>
        </nav>

        <div className="sidebar-bottom">
          <div className="help-card">
            <div className="help-symbol">?</div>
            <strong>Need assistance?</strong>
            <p>We're here to help you get things fixed.</p>
            <span className="support-note">AbujaFix customer support</span>
          </div>
          <button className="logout-button" onClick={handleLogout}>
            <span>↪</span> Sign Out
          </button>
        </div>
      </aside>

      <section className="main-area">
        <header className="topbar">
          <div className="page-heading">
            <span>Customer Portal</span>
            <span className="crumb-separator">/</span>
            <strong>Overview</strong>
          </div>

          <div className="top-actions">
  <div className="notification-wrap">
    <button
      type="button"
      className="notification-button"
      onClick={() => setNotificationsOpen((open) => !open)}
      aria-label={`Notifications, ${unreadNotifications} unread`}
      aria-expanded={notificationsOpen}
    >
      <span aria-hidden="true">🔔</span>
      {unreadNotifications > 0 && (
        <span className="notification-count">
          {unreadNotifications > 99 ? "99+" : unreadNotifications}
        </span>
      )}
    </button>

    {notificationsOpen && (
      <div className="notification-panel">
        <div className="notification-panel-heading">
          <div>
            <strong>Notifications</strong>
            <small>{unreadNotifications} unread</small>
          </div>
          <button
            type="button"
            onClick={() => setNotificationsOpen(false)}
            aria-label="Close notifications"
          >
            ×
          </button>
        </div>

        {notifications.length === 0 ? (
          <p className="notification-empty">No notifications yet.</p>
        ) : (
          <div className="notification-list">
            {notifications.map((notification) => (
              <button
                type="button"
                key={notification.id}
                className={`notification-item ${
                  notification.is_read ? "" : "unread"
                }`}
                onClick={() => {
                  void markNotificationRead(notification.id);
                }}
              >
                <span className="notification-dot" />
                <span className="notification-item-copy">
                  <strong>{notification.title}</strong>
                  <span>{notification.message}</span>
                  <small>
                    {new Date(notification.created_at).toLocaleString()}
                  </small>
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    )}
  </div>
  <div className="top-user"></div>
            <div className="top-avatar">
              {avatarUrl ? (
                <img src={avatarUrl} alt="Your profile" />
              ) : (
                (profile?.full_name || "C").charAt(0).toUpperCase()
              )}
            </div>
            <div className="top-user-info">
              <strong>{profile?.full_name || "Customer"}</strong>
              <small>Customer Account</small>
            </div>
          </div>
        </header>

        <div className="content">
          <section className="welcome-banner">
            <div className="welcome-copy">
              <span className="eyebrow">YOUR ABUJAFIX ACCOUNT</span>
              <h1>
                Welcome back,{" "}
                {(profile?.full_name || "Customer").split(" ")[0]}!
              </h1>
              <p>
                Your home services, repairs and technicians — all in one
                convenient place.
              </p>
              <a href="/request-service" className="primary-button">
                <span>＋</span> Request a Technician
              </a>
            </div>
            <div className="banner-art" aria-hidden="true">
              <span className="art-circle circle-one" />
              <span className="art-circle circle-two" />
              <span className="art-house">⌂</span>
            </div>
            <div className="banner-bottom-line" />
          </section>

          {error && (
            <div className="message error-message">
              <span>!</span> {error}
              <button onClick={() => setError("")} aria-label="Dismiss error">
                ×
              </button>
            </div>
          )}

          {success && (
            <div className="message success-message">
              <span>✓</span> {success}
              <button
                onClick={() => setSuccess("")}
                aria-label="Dismiss message"
              >
                ×
              </button>
            </div>
          )}

          <section className="section-heading">
            <div>
              <span className="section-kicker">AT A GLANCE</span>
              <h2>Your Service Overview</h2>
              <p>A quick look at your AbujaFix activity.</p>
            </div>
            <a href="/request-service" className="small-new-request">
              + New Request
            </a>
          </section>

          <section className="stats-grid">
            <article className="stat-card">
              <div className="stat-top">
                <span className="stat-icon blue-icon">▤</span>
                <span className="stat-trend">ALL TIME</span>
              </div>
              <div className="stat-number">{jobs.length}</div>
              <div className="stat-label">Total Requests</div>
              <div className="stat-foot">All your service requests</div>
            </article>

            <article className="stat-card">
              <div className="stat-top">
                <span className="stat-icon orange-icon">◷</span>
                <span className="stat-trend">IN PROGRESS</span>
              </div>
              <div className="stat-number">{activeJobs}</div>
              <div className="stat-label">Active Requests</div>
              <div className="stat-foot">Awaiting completion</div>
            </article>

            <article className="stat-card">
              <div className="stat-top">
                <span className="stat-icon green-icon">✓</span>
                <span className="stat-trend">FINISHED</span>
              </div>
              <div className="stat-number">{completedJobs}</div>
              <div className="stat-label">Completed Jobs</div>
              <div className="stat-foot">Successfully completed</div>
            </article>
          </section>

          <section className="profile-card">
            <div className="card-heading">
              <div>
                <span className="section-kicker">ACCOUNT SETTINGS</span>
                <h2>My Profile</h2>
                <p>Manage your personal account information.</p>
              </div>
              <button
                className="outline-button"
                onClick={() => {
                  setEditOpen(!editOpen);
                  setError("");
                  setSuccess("");
                }}
              >
                {editOpen ? "Cancel Editing" : "✎ Edit Profile"}
              </button>
            </div>

            <div className="profile-body">
              <div className="avatar-section">
                <div className="large-avatar">
                  {avatarUrl ? (
                    <img src={avatarUrl} alt="Customer profile" />
                  ) : (
                    (profile?.full_name || "C").charAt(0).toUpperCase()
                  )}
                  <span className="avatar-online" />
                </div>
                <div className="avatar-name">
                  {profile?.full_name || "Customer"}
                </div>
                <div className="avatar-role">AbujaFix Customer</div>
                <div className="avatar-actions">
                  <button
                    className="photo-button"
                    onClick={() => fileInput.current?.click()}
                    disabled={uploading}
                  >
                    {uploading ? "Uploading..." : "Change Photo"}
                  </button>
                  {profile?.avatar_path && (
                    <button
                      className="remove-photo"
                      onClick={handleRemoveAvatar}
                    >
                      Remove
                    </button>
                  )}
                  <input
                    ref={fileInput}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    hidden
                    onChange={handleAvatarUpload}
                  />
                  <small>JPG, PNG or WebP · Max 2 MB</small>
                </div>
              </div>

              {editOpen ? (
                <div className="profile-fields edit-fields">
                  <label>
                    Full Name
                    <input
                      value={fullName}
                      onChange={(event) => setFullName(event.target.value)}
                      placeholder="Enter your full name"
                    />
                  </label>
                  <label>
                    Phone Number
                    <input
                      value={phone}
                      onChange={(event) => setPhone(event.target.value)}
                      placeholder="Enter your phone number"
                    />
                  </label>
                  <div className="save-row">
                    <button
                      className="primary-button"
                      onClick={handleSaveProfile}
                      disabled={saving}
                    >
                      {saving ? "Saving..." : "Save Changes"}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="profile-fields">
                  <div className="profile-field">
                    <span>FULL NAME</span>
                    <strong>{profile?.full_name || "Not provided"}</strong>
                  </div>
                  <div className="profile-field">
                    <span>EMAIL ADDRESS</span>
                    <strong>{profile?.email || "Not provided"}</strong>
                  </div>
                  <div className="profile-field">
                    <span>PHONE NUMBER</span>
                    <strong>{profile?.phone || "Not provided"}</strong>
                  </div>
                  <div className="profile-field">
                    <span>ACCOUNT TYPE</span>
                    <strong>Customer Account</strong>
                  </div>
                </div>
              )}
            </div>
          </section>

          <section className="requests-section">
            <div className="section-heading request-heading">
              <div>
                <span className="section-kicker">SERVICE ACTIVITY</span>
                <h2>My Service Requests</h2>
                <p>View quotes, payments and the progress of your requests.</p>
              </div>
              <a href="/request-service" className="outline-button">
                + New Request
              </a>
            </div>

            {jobs.length === 0 ? (
              <div className="empty-state">
                <div className="empty-icon">⌂</div>
                <h3>No service requests yet</h3>
                <p>
                  When you request a technician, your service history and
                  updates will appear here.
                </p>
                <a href="/request-service" className="primary-button">
                  Request Your First Service
                </a>
              </div>
            ) : (
              <div className="jobs-list">
                {jobs.map((job) => {
                  const amount = Number(job.quoted_amount);
                  const quoteStatus = (
                    job.quote_status || "not_sent"
                  ).toLowerCase();

                  const hasValidQuote =
                    job.quoted_amount !== null &&
                    Number.isFinite(amount) &&
                    amount > 0;

                  const hasAcceptedQuote =
                    quoteStatus === "accepted" &&
                    Boolean(job.quote_accepted_at) &&
                    hasValidQuote;

                  const awaitingQuoteDecision =
                    quoteStatus === "sent" &&
                    !job.quote_accepted_at &&
                    hasValidQuote;

                  const paymentStatus = (
                    job.payment_status || "unpaid"
                  ).toLowerCase();

                  return (
                    <article className="job-card" key={job.id}>
                      <div className="job-main">
                        <div className="job-icon">⌂</div>
                        <div className="job-details">
                          <div className="job-title-row">
                            <h3>{job.service_category}</h3>
                            <span
                              className={`status mobile-status ${getStatusClass(job.status)}`}
                            >
                              {getStatus(job.status)}
                            </span>
                          </div>
                          <p className="job-location">
                            <span>⌖</span> {job.location}
                          </p>
                          <small>
                            Submitted{" "}
                            {new Date(job.created_at).toLocaleDateString()}
                          </small>

                          {awaitingQuoteDecision && (
                            <div className="quote-details">
                              <span>
                                Technician's Quote — Awaiting Your Decision
                              </span>
                              <strong>{formatNaira(amount)}</strong>
                            </div>
                          )}

                          {hasAcceptedQuote && (
                            <div className="quote-details">
                              <span>Accepted Quote</span>
                              <strong>{formatNaira(amount)}</strong>
                            </div>
                          )}

                          {quoteStatus === "rejected" && (
                            <div className="quote-details rejected-quote">
                              <span>Quote Rejected</span>
                              <small>
                                Waiting for the technician to submit a revised
                                quote.
                              </small>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="job-status-area">
                        <span
                          className={`status desktop-status ${getStatusClass(job.status)}`}
                        >
                          {getStatus(job.status)}
                        </span>
                        <div className="reference">
                          <span>Ref: {job.id.slice(0, 8)}...</span>
                          <button onClick={() => copyReference(job.id)}>
                            Copy
                          </button>
                        </div>
                        {paymentStatus === "paid" && (
                          <span className="paid-label">
                            ✓ Payment Confirmed
                          </span>
                        )}
                        {paymentStatus === "pending" && (
                          <span className="pending-payment-label">
                            Payment Processing
                          </span>
                        )}
                      </div>

                      <div className="job-actions">
                        {awaitingQuoteDecision && (
                          <>
                            <button
                              className="accept-quote-button"
                              onClick={() =>
                                respondToQuote(job.id, "accepted")
                              }
                              disabled={respondingJobId !== null}
                            >
                              {respondingJobId === job.id
                                ? "Please wait..."
                                : "Accept Quote"}
                            </button>
                            <button
                              className="reject-quote-button"
                              onClick={() =>
                                respondToQuote(job.id, "rejected")
                              }
                              disabled={respondingJobId !== null}
                            >
                              Reject Quote
                            </button>
                          </>
                        )}

                        {hasAcceptedQuote && paymentStatus !== "paid" && (
                          <button
                            className="pay-button"
                            onClick={() => handlePayment(job.id)}
                            disabled={
                              paymentStatus === "pending" ||
                              payingJobId !== null
                            }
                          >
                            {payingJobId === job.id
                              ? "Connecting..."
                              : paymentStatus === "pending"
                                ? "Payment Pending"
                                : "Pay Now"}
                          </button>
                        )}

                        <a
                          className="track-button"
                          href={`/track-job?reference=${encodeURIComponent(job.id)}`}
                        >
                          Track Request →
                        </a>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          <footer className="footer">
            <span>© 2026 AbujaFix. All rights reserved.</span>
            <span>Find Trusted Technicians. Fix It Fast.</span>
          </footer>
        </div>
      </section>

      <style jsx>{`
        * {
          box-sizing: border-box;
        }

        .dashboard {
          min-height: 100vh;
          display: flex;
          background: #f3f6fb;
          color: #172b46;
          font-family: Arial, Helvetica, sans-serif;
        }

        .sidebar {
          width: 255px;
          min-height: 100vh;
          background: #102b50;
          color: white;
          padding: 28px 18px 20px;
          display: flex;
          flex-direction: column;
          flex-shrink: 0;
        }

        .brand {
          display: flex;
          align-items: center;
          gap: 12px;
          text-decoration: none;
          color: white;
          padding: 0 8px 38px;
        }

        .brand-mark {
          width: 43px;
          height: 43px;
          display: grid;
          place-items: center;
          background: #f28c28;
          color: white;
          border-radius: 13px;
          font-size: 24px;
          font-weight: 900;
          box-shadow: 0 7px 18px #071c353f;
        }

        .brand-copy strong {
          display: block;
          font-size: 21px;
          letter-spacing: -0.6px;
        }

        .brand-copy small {
          display: block;
          color: #9fb5d0;
          font-size: 9px;
          letter-spacing: 1.4px;
          margin-top: 5px;
        }

        .side-label {
          color: #7895b7;
          font-size: 10px;
          letter-spacing: 1.5px;
          font-weight: bold;
          padding: 0 12px;
          margin-bottom: 13px;
        }

        .navigation {
          display: grid;
          gap: 6px;
        }

        .side-link {
          color: #c8d7e9;
          text-decoration: none;
          padding: 13px 14px;
          border-radius: 9px;
          display: flex;
          align-items: center;
          gap: 12px;
          font-size: 12px;
          transition: background 0.2s, color 0.2s;
        }

        .nav-icon {
          width: 22px;
          text-align: center;
          font-size: 19px;
        }

        .side-link:hover,
        .side-link.selected {
          background: #1d4778;
          color: white;
        }

        .side-link.selected {
          box-shadow: inset 3px 0 #f28c28;
        }

        .sidebar-bottom {
          margin-top: auto;
        }

        .help-card {
          background: #1a416d;
          border: 1px solid #31577f;
          border-radius: 13px;
          padding: 17px;
          margin: 25px 0 20px;
        }

        .help-symbol {
          width: 25px;
          height: 25px;
          display: grid;
          place-items: center;
          border-radius: 50%;
          background: #f28c28;
          color: white;
          font-size: 13px;
          font-weight: bold;
          margin-bottom: 12px;
        }

        .help-card strong {
          font-size: 12px;
        }

        .help-card p {
          font-size: 11px;
          line-height: 1.6;
          color: #c4d3e5;
          margin: 8px 0;
        }

        .support-note {
          color: #ffb15d;
          font-size: 10px;
          font-weight: bold;
        }

        .logout-button {
          border: 0;
          border-top: 1px solid #31506f;
          padding: 18px 10px 0;
          background: transparent;
          color: #e0e9f5;
          width: 100%;
          text-align: left;
          cursor: pointer;
          font-size: 13px;
        }

        .logout-button span {
          margin-right: 10px;
          font-size: 17px;
        }

        .main-area {
          min-width: 0;
          flex: 1;
        }

        .topbar {
          height: 76px;
          background: white;
          border-bottom: 1px solid #e7edf5;
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 0 38px;
        }

        .page-heading {
          font-size: 12px;
        }

        .page-heading span:first-child {
          color: #8a98aa;
        }

        .crumb-separator {
          color: #b6c0cd;
          margin: 0 8px;
        }

        .page-heading strong {
          color: #18365c;
        }

        .top-user {
        .top-actions {
  display: flex;
  align-items: center;
  gap: 16px;
}

.notification-wrap {
  position: relative;
}

.notification-button {
  position: relative;
  width: 42px;
  height: 42px;
  border: 1px solid #e5e7eb;
  border-radius: 50%;
  background: #ffffff;
  cursor: pointer;
  font-size: 18px;
}

.notification-count {
  position: absolute;
  top: -5px;
  right: -5px;
  min-width: 19px;
  height: 19px;
  padding: 0 5px;
  border-radius: 20px;
  background: #dc2626;
  color: #ffffff;
  font-size: 11px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
}

.notification-panel {
  position: absolute;
  top: calc(100% + 12px);
  right: 0;
  width: min(360px, calc(100vw - 28px));
  max-height: 420px;
  overflow-y: auto;
  background: #ffffff;
  border: 1px solid #e5e7eb;
  border-radius: 14px;
  box-shadow: 0 12px 35px rgba(0, 0, 0, 0.12);
  z-index: 100;
}

.notification-panel-heading {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px;
  border-bottom: 1px solid #e5e7eb;
}

.notification-panel-heading div {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.notification-panel-heading small,
.notification-item-copy small {
  color: #6b7280;
  font-size: 12px;
}

.notification-panel-heading button {
  border: 0;
  background: transparent;
  font-size: 22px;
  cursor: pointer;
}

.notification-empty {
  padding: 22px 16px;
  color: #6b7280;
  text-align: center;
  font-size: 14px;
}

.notification-list {
  display: flex;
  flex-direction: column;
}

.notification-item {
  display: flex;
  gap: 10px;
  width: 100%;
  padding: 14px 16px;
  border: 0;
  border-bottom: 1px solid #f1f5f9;
  background: #ffffff;
  text-align: left;
  cursor: pointer;
}

.notification-item.unread {
  background: #f0f7ff;
}

.notification-dot {
  width: 8px;
  height: 8px;
  flex-shrink: 0;
  margin-top: 6px;
  border-radius: 50%;
  background: transparent;
}

.notification-item.unread .notification-dot {
  background: #2563eb;
}

.notification-item-copy {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
}

.notification-item-copy strong {
  color: #111827;
  font-size: 13px;
}

.notification-item-copy span {
  color: #4b5563;
  font-size: 13px;
  line-height: 1.5;
}

.notification-item-copy small {
  font-size: 11px;
}
          display: flex;
          align-items: center;
          gap: 11px;
        }

        .top-avatar {
          width: 40px;
          height: 40px;
          border-radius: 50%;
          background: #e7effa;
          color: #1757a0;
          display: grid;
          place-items: center;
          font-weight: bold;
          overflow: hidden;
          border: 2px solid #edf2f8;
        }

        .top-avatar img,
        .large-avatar img {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }

        .top-user-info strong,
        .top-user-info small {
          display: block;
        }

        .top-user-info strong {
          font-size: 12px;
        }

        .top-user-info small {
          color: #8996a8;
          font-size: 10px;
          margin-top: 4px;
        }

        .content {
          max-width: 1500px;
          margin: auto;
          padding: 30px 38px;
        }

        .welcome-banner {
          min-height: 205px;
          background: linear-gradient(115deg, #102e54 0%, #174d83 62%, #2167a8 100%);
          border-radius: 16px;
          padding: 32px 35px;
          color: white;
          position: relative;
          overflow: hidden;
          display: flex;
          align-items: center;
          justify-content: space-between;
          box-shadow: 0 12px 30px #173c641c;
        }

        .welcome-copy {
          position: relative;
          z-index: 2;
        }

        .eyebrow {
          color: #c6d9ef;
          font-size: 10px;
          font-weight: bold;
          letter-spacing: 1.7px;
        }

        .welcome-banner h1 {
          font-size: 29px;
          letter-spacing: -0.8px;
          margin: 12px 0 9px;
        }

        .welcome-banner p {
          color: #d5e3f3;
          font-size: 12px;
          margin: 0 0 21px;
          max-width: 480px;
          line-height: 1.7;
        }

        .banner-art {
          width: 240px;
          height: 180px;
          position: absolute;
          right: 25px;
          top: 10px;
          display: grid;
          place-items: center;
          pointer-events: none;
        }

        .art-house {
          color: #ffffff22;
          font-size: 170px;
          line-height: 1;
          position: relative;
          z-index: 1;
        }

        .art-circle {
          position: absolute;
          border: 1px solid #ffffff20;
          border-radius: 50%;
        }

        .circle-one {
          width: 190px;
          height: 190px;
        }

        .circle-two {
          width: 145px;
          height: 145px;
        }

        .banner-bottom-line {
          position: absolute;
          height: 4px;
          bottom: 0;
          left: 0;
          width: 100%;
          background: linear-gradient(90deg, #f28c28 0%, #f28c28 25%, #ffffff16 25%);
        }

        .primary-button {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          border: 0;
          border-radius: 8px;
          background: #f28c28;
          color: white;
          padding: 12px 17px;
          text-decoration: none;
          font-size: 12px;
          font-weight: bold;
          cursor: pointer;
          transition: background 0.2s, transform 0.2s;
        }

        .primary-button:hover {
          background: #df7816;
          transform: translateY(-1px);
        }

        .primary-button:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .message {
          margin-top: 18px;
          padding: 13px 15px;
          border-radius: 9px;
          font-size: 12px;
          display: flex;
          align-items: center;
          gap: 9px;
        }

        .message > span {
          font-weight: bold;
        }

        .message button {
          margin-left: auto;
          border: 0;
          background: transparent;
          color: inherit;
          font-size: 18px;
          cursor: pointer;
        }

        .error-message {
          background: #fff0ef;
          color: #b42318;
          border: 1px solid #f8d5d1;
        }

        .success-message {
          background: #eaf8ef;
          color: #207443;
          border: 1px solid #d2eedb;
        }

        .section-heading {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 15px;
          margin: 31px 0 17px;
        }

        .section-kicker {
          color: #e28a2b;
          font-size: 9px;
          font-weight: bold;
          letter-spacing: 1.4px;
        }

        .section-heading h2,
        .card-heading h2 {
          font-size: 18px;
          letter-spacing: -0.3px;
          margin: 5px 0 0;
          color: #18365c;
        }

        .section-heading p,
        .card-heading p {
          color: #8a98aa;
          font-size: 11px;
          margin: 6px 0 0;
          line-height: 1.5;
        }

        .small-new-request {
          color: #245b96;
          text-decoration: none;
          font-size: 11px;
          font-weight: bold;
        }

        .stats-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 17px;
        }

        .stat-card {
          background: white;
          border: 1px solid #e9eef5;
          border-radius: 13px;
          padding: 19px 21px;
          min-height: 153px;
          box-shadow: 0 4px 16px #193b6108;
        }

        .stat-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
        }

        .stat-icon {
          width: 42px;
          height: 42px;
          display: grid;
          place-items: center;
          border-radius: 11px;
          font-size: 21px;
        }

        .blue-icon {
          background: #eaf2ff;
          color: #2865b0;
        }

        .orange-icon {
          background: #fff3e5;
          color: #e58a26;
        }

        .green-icon {
          background: #e9f8ef;
          color: #2b9860;
        }

        .stat-trend {
          color: #a0acbb;
          font-size: 8px;
          font-weight: bold;
          letter-spacing: 1px;
        }

        .stat-number {
          color: #18365c;
          font-size: 27px;
          font-weight: 800;
          margin-top: 12px;
        }

        .stat-label {
          color: #53657d;
          font-size: 11px;
          font-weight: bold;
          margin-top: 2px;
        }

        .stat-foot {
          color: #a1acba;
          font-size: 9px;
          margin-top: 5px;
        }

        .profile-card {
          background: white;
          border: 1px solid #e9eef5;
          border-radius: 13px;
          margin-top: 24px;
          padding: 23px;
          box-shadow: 0 4px 16px #193b6108;
        }

        .card-heading {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding-bottom: 19px;
          border-bottom: 1px solid #edf1f6;
        }

        .outline-button {
          border: 1px solid #d8e2ee;
          background: white;
          color: #245b96;
          border-radius: 8px;
          padding: 10px 13px;
          text-decoration: none;
          font-size: 11px;
          font-weight: bold;
          cursor: pointer;
          white-space: nowrap;
        }

        .outline-button:hover {
          background: #f4f8fd;
        }

        .profile-body {
          display: flex;
          gap: 32px;
          padding-top: 23px;
        }

        .avatar-section {
          width: 185px;
          flex-shrink: 0;
          display: flex;
          flex-direction: column;
          align-items: center;
          text-align: center;
        }

        .large-avatar {
          width: 88px;
          height: 88px;
          border-radius: 50%;
          background: #e8f0fb;
          color: #1d5c9e;
          display: grid;
          place-items: center;
          font-size: 33px;
          font-weight: bold;
          overflow: hidden;
          border: 4px solid #f2f6fc;
          position: relative;
        }

        .avatar-online {
          position: absolute;
          width: 13px;
          height: 13px;
          background: #25a45d;
          border: 2px solid white;
          border-radius: 50%;
          right: 1px;
          bottom: 3px;
        }

        .avatar-name {
          color: #263b56;
          font-size: 12px;
          font-weight: bold;
          margin-top: 11px;
        }

        .avatar-role {
          color: #98a5b5;
          font-size: 10px;
          margin-top: 4px;
        }

        .avatar-actions {
          display: flex;
          flex-wrap: wrap;
          justify-content: center;
          gap: 9px;
          margin-top: 12px;
        }

        .photo-button,
        .remove-photo {
          border: 0;
          background: transparent;
          color: #2465aa;
          font-size: 10px;
          font-weight: bold;
          cursor: pointer;
        }

        .remove-photo {
          color: #bd4b4b;
        }

        .photo-button:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .avatar-actions small {
          flex-basis: 100%;
          color: #9aa6b5;
          font-size: 9px;
        }

        .profile-fields {
          flex: 1;
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 22px 28px;
          align-content: start;
        }

        .profile-field span {
          display: block;
          color: #9aa6b5;
          font-size: 9px;
          font-weight: bold;
          letter-spacing: 0.7px;
        }

        .profile-field strong {
          display: block;
          color: #263b56;
          font-size: 12px;
          margin-top: 8px;
          overflow-wrap: anywhere;
        }

        .edit-fields label {
          display: block;
          color: #52647a;
          font-size: 11px;
          font-weight: bold;
        }

        .edit-fields input {
          display: block;
          width: 100%;
          margin-top: 8px;
          border: 1px solid #dce4ee;
          border-radius: 8px;
          padding: 12px;
          font-size: 12px;
          color: #172b46;
          outline: none;
          background: #fbfcfe;
        }

        .edit-fields input:focus {
          border-color: #397cc1;
          background: white;
        }

        .save-row {
          grid-column: 1 / -1;
        }

        .requests-section {
          margin-top: 32px;
        }

        .request-heading {
          margin-top: 0;
        }

        .jobs-list {
          display: grid;
          gap: 13px;
        }

        .job-card {
          background: white;
          border: 1px solid #e9eef5;
          border-radius: 12px;
          padding: 19px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          box-shadow: 0 3px 12px #193b6106;
          transition: border-color 0.2s, box-shadow 0.2s;
        }

        .job-card:hover {
          border-color: #cbdced;
          box-shadow: 0 7px 20px #193b610c;
        }

        .job-main {
          display: flex;
          align-items: flex-start;
          gap: 13px;
          min-width: 0;
          flex: 1;
        }

        .job-icon {
          width: 43px;
          height: 43px;
          border-radius: 11px;
          background: #edf4fd;
          color: #2866a9;
          display: grid;
          place-items: center;
          font-size: 22px;
          flex-shrink: 0;
        }

        .job-details {
          min-width: 0;
        }

        .job-details h3 {
          font-size: 13px;
          color: #18365c;
          margin: 0 0 7px;
        }

        .job-details p {
          font-size: 10px;
          color: #7f8da0;
          margin: 0 0 6px;
        }

        .job-location span {
          color: #e28a2b;
        }

        .job-details small {
          color: #a0abba;
          font-size: 10px;
        }

        .quote-details {
          display: flex;
          flex-direction: column;
          gap: 5px;
          margin-top: 11px;
          padding: 10px 12px;
          background: #f2f7fd;
          border-left: 3px solid #3478b9;
          border-radius: 5px;
        }

        .quote-details span {
          color: #71839a;
          font-size: 10px;
        }

        .quote-details strong {
          color: #173e6c;
          font-size: 15px;
        }

        .rejected-quote {
          background: #fff5f4;
          border-left-color: #c7473c;
        }

        .rejected-quote span {
          color: #b42318;
          font-weight: bold;
        }

        .rejected-quote small {
          color: #7f8da0;
          line-height: 1.5;
        }

        .job-status-area {
          text-align: center;
          min-width: 130px;
        }

        .status {
          display: inline-block;
          padding: 7px 10px;
          border-radius: 20px;
          font-size: 9px;
          font-weight: bold;
          white-space: nowrap;
        }

        .pending {
          background: #fff4e5;
          color: #b9781e;
        }

        .assigned {
          background: #eaf2ff;
          color: #2865b0;
        }

        .progress {
          background: #e9f3ff;
          color: #2769b0;
        }

        .completed {
          background: #e8f7ee;
          color: #25834f;
        }

        .reference {
          margin-top: 9px;
          font-size: 9px;
          color: #9aa6b5;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 5px;
        }

        .reference button {
          background: none;
          border: 0;
          color: #2866a9;
          cursor: pointer;
          font-size: 9px;
          font-weight: bold;
        }

        .paid-label,
        .pending-payment-label {
          display: block;
          margin-top: 8px;
          font-size: 9px;
          font-weight: bold;
        }

        .paid-label {
          color: #25834f;
        }

        .pending-payment-label {
          color: #b9781e;
        }

        .job-actions {
          display: flex;
          align-items: center;
          justify-content: flex-end;
          gap: 8px;
          flex-wrap: wrap;
        }

        .accept-quote-button,
        .reject-quote-button {
          border: 0;
          border-radius: 7px;
          padding: 10px 12px;
          font-size: 10px;
          font-weight: bold;
          cursor: pointer;
          white-space: nowrap;
        }

        .accept-quote-button {
          background: #16834a;
          color: white;
        }

        .accept-quote-button:hover {
          background: #116b3b;
        }

        .reject-quote-button {
          background: #fff0ef;
          color: #b42318;
        }

        .reject-quote-button:hover {
          background: #ffe0dd;
        }

        .accept-quote-button:disabled,
        .reject-quote-button:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .pay-button {
          border: 0;
          border-radius: 7px;
          padding: 10px 13px;
          background: #1762bd;
          color: white;
          font-size: 10px;
          font-weight: bold;
          cursor: pointer;
          white-space: nowrap;
        }

        .pay-button:hover {
          background: #104d96;
        }

        .pay-button:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .track-button {
          color: #2465aa;
          font-size: 10px;
          font-weight: bold;
          text-decoration: none;
          white-space: nowrap;
          padding: 9px 3px;
        }

        .track-button:hover {
          color: #f28c28;
        }

        .empty-state {
          background: white;
          border: 1px solid #e9eef5;
          border-radius: 13px;
          text-align: center;
          padding: 45px 20px;
        }

        .empty-icon {
          width: 58px;
          height: 58px;
          border-radius: 50%;
          background: #edf4fd;
          color: #2866a9;
          display: grid;
          place-items: center;
          font-size: 27px;
          margin: 0 auto 15px;
        }

        .empty-state h3 {
          color: #18365c;
          font-size: 15px;
          margin: 0 0 8px;
        }

        .empty-state p {
          color: #8a98aa;
          font-size: 11px;
          line-height: 1.7;
          margin: 0 auto 18px;
          max-width: 380px;
        }

        .footer {
          display: flex;
          justify-content: space-between;
          gap: 15px;
          color: #9aa6b5;
          font-size: 10px;
          padding: 29px 0 5px;
        }

        .mobile-status {
          display: none;
        }

        @media (max-width: 1100px) {
          .sidebar {
            width: 220px;
          }

          .content {
            padding: 25px 22px;
          }

          .topbar {
            padding: 0 22px;
          }

          .job-card {
            flex-wrap: wrap;
          }

          .job-status-area {
            text-align: left;
          }

          .reference {
            justify-content: flex-start;
          }

          .job-actions {
            justify-content: flex-start;
          }
        }

        @media (max-width: 760px) {
          .dashboard {
            display: block;
          }

          .sidebar {
            width: 100%;
            min-height: auto;
            padding: 14px 13px 11px;
            display: block;
          }

          .brand {
            padding: 0 5px 13px;
          }

          .brand-mark {
            width: 36px;
            height: 36px;
            font-size: 20px;
          }

          .brand-copy strong {
            font-size: 18px;
          }

          .brand-copy small {
            font-size: 8px;
          }

          .side-label,
          .sidebar-bottom {
            display: none;
          }

          .navigation {
            display: flex;
            overflow-x: auto;
            gap: 5px;
            padding-bottom: 3px;
            scrollbar-width: none;
          }

          .navigation::-webkit-scrollbar {
            display: none;
          }

          .side-link {
            display: inline-flex;
            flex: 0 0 auto;
            padding: 9px 10px;
            margin: 0;
            font-size: 10px;
            white-space: nowrap;
          }

          .nav-icon {
            font-size: 14px;
            width: auto;
          }

          .topbar {
            height: 62px;
            padding: 0 15px;
          }

          .top-user-info {
            display: none;
          }

          .top-avatar {
            width: 35px;
            height: 35px;
          }

          .content {
            padding: 17px 13px;
          }

          .welcome-banner {
            min-height: 185px;
            padding: 24px 19px;
          }

          .welcome-banner h1 {
            font-size: 23px;
          }

          .welcome-banner p {
            font-size: 11px;
            max-width: 290px;
          }

          .banner-art {
            right: -90px;
            opacity: 0.6;
          }

          .stats-grid {
            grid-template-columns: 1fr;
            gap: 10px;
          }

          .stat-card {
            min-height: auto;
            padding: 14px 16px;
            display: grid;
            grid-template-columns: 45px 1fr;
            grid-template-rows: auto auto auto;
            column-gap: 12px;
          }

          .stat-top {
            grid-row: 1 / 4;
            align-self: center;
          }

          .stat-trend {
            display: none;
          }

          .stat-number {
            margin-top: 0;
            font-size: 22px;
          }

          .stat-label {
            margin-top: 1px;
          }

          .stat-foot {
            margin-top: 3px;
          }

          .profile-card {
            padding: 17px;
          }

          .profile-body {
            flex-direction: column;
            align-items: center;
            gap: 23px;
          }

          .avatar-section {
            width: 100%;
          }

          .profile-fields {
            width: 100%;
          }

          .job-card {
            align-items: flex-start;
            flex-direction: column;
            padding: 16px;
            gap: 13px;
          }

          .job-main {
            width: 100%;
          }

          .job-status-area {
            text-align: left;
            width: 100%;
            padding-left: 56px;
          }

          .reference {
            justify-content: flex-start;
          }

          .job-actions {
            justify-content: flex-start;
            width: 100%;
            padding-left: 56px;
          }

          .desktop-status {
            display: none;
          }

          .mobile-status {
            display: inline-block;
          }

          .job-title-row {
            display: flex;
            align-items: center;
            flex-wrap: wrap;
            gap: 8px;
          }

          .job-title-row h3 {
            margin: 0;
          }

          .footer {
            flex-direction: column;
            line-height: 1.6;
          }
        }

        @media (max-width: 430px) {
          .content {
            padding: 14px 10px;
          }

          .welcome-banner {
            padding: 21px 15px;
          }

          .welcome-banner h1 {
            font-size: 21px;
          }

          .welcome-banner p {
            max-width: 240px;
          }

          .section-heading h2,
          .card-heading h2 {
            font-size: 16px;
          }

          .section-heading p,
          .card-heading p {
            font-size: 10px;
          }

          .profile-fields {
            grid-template-columns: 1fr;
            gap: 17px;
          }

          .card-heading {
            align-items: flex-start;
            gap: 10px;
          }

          .outline-button {
            padding: 9px 10px;
            font-size: 10px;
          }

          .request-heading {
            align-items: flex-start;
            gap: 10px;
          }

          .job-actions {
            padding-left: 0;
          }

          .job-status-area {
            padding-left: 0;
          }

          .job-actions button {
            flex: 1 1 auto;
          }
        }
      `}</style>
    </main>
  );
}
