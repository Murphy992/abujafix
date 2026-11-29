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
const [availableEarnings, setAvailableEarnings] = useState(0);
const [pendingEarnings, setPendingEarnings] = useState(0);
const [totalEarnings, setTotalEarnings] = useState(0);
const [walletLoading, setWalletLoading] = useState(false);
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
const { data: walletData, error: walletError } =
  await supabase.rpc("get_technician_wallet_summary");

if (walletError) {
  setMessage(walletError.message);
} else {
  setAvailableEarnings(
    Number(walletData?.available_earnings ?? 0)
  );
  setPendingEarnings(
    Number(walletData?.pending_earnings ?? 0)
  );
  setTotalEarnings(
    Number(walletData?.total_earnings ?? 0)
  );
}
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

    await loadJobs(technician!.id);

    setMessage(
      status === "completed"
        ? "Job completed successfully. Your earnings are now available."
        : "Job status updated successfully."
    );

    setUpdatingJob("");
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

    await loadJobs(technician!.id);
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

    await loadJobs(technician!.id);
    setQuoteAmounts((current) => ({ ...current, [jobId]: "" }));
    setMessage("Your quote has been submitted successfully.");
    setSubmittingQuote("");
  }

  async function handleSignOut() {
    await supabase.auth.signOut();
    router.replace("/technician-login");
  }

  if (loading) {
    return <main style={{ padding: "30px" }}>Loading technician dashboard...</main>;
  }

  if (!technician) {
    return <main style={{ padding: "30px" }}>Unable to load technician profile.</main>;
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
<div className="wallet-card">
  <h2>My Wallet</h2>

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

  <p>Withdrawals are subject to admin approval.</p>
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