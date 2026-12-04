
"use client";

import type { FormEvent } from "react";

const services = [
  { icon: "⚡", name: "Electrical Services", desc: "Wiring, repairs and professional installations", number: "01" },
  { icon: "☀️", name: "Solar & Inverters", desc: "Solar energy and dependable backup power", number: "02" },
  { icon: "📹", name: "CCTV & Security", desc: "Security cameras and protection systems", number: "03" },
  { icon: "🌐", name: "Networking & Fibre", desc: "Internet, routers and fibre connections", number: "04" },
  { icon: "🚰", name: "Plumbing", desc: "Pipe repairs, leaks and water systems", number: "05" },
  { icon: "❄️", name: "AC Services", desc: "Air conditioning repairs and maintenance", number: "06" },
];

export default function Home() {
  function handleBooking(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const form = event.currentTarget;
    const data = new FormData(form);

    const name = String(data.get("name") || "");
    const phone = String(data.get("phone") || "");
    const service = String(data.get("service") || "");
    const location = String(data.get("location") || "");
    const message = String(data.get("message") || "");

    const bookingMessage = `Hello AbujaFix! I would like to request a service.
Customer name: ${name}
Phone number: ${phone}
Service needed: ${service}
Location: ${location}
Problem description: ${message}`;

    const whatsappUrl = `https://wa.me/2347064522351?text=${encodeURIComponent(bookingMessage)}`;

    window.open(whatsappUrl, "_blank", "noopener,noreferrer");
  }

  return (
    <main className="af-home">
      <nav className="af-nav">
        <a href="/" className="af-logo">
          <span className="af-logo-icon">A</span>
          <span>Abuja<span>Fix</span></span>
        </a>

        <div className="af-nav-links">
          <a href="#services">Services</a>
          <a href="#how">How it works</a>
          <a href="/technicians">Find a technician</a>
          <a href="/track-job">Track a job</a>
          <a href="/customer-login">Login</a>
        </div>

        <a href="/request-service" className="af-nav-cta">
          Get started <span>→</span>
        </a>
      </nav>

      <section className="af-hero">
        <div className="af-hero-content">
          <div className="af-eyebrow">
            <span className="af-live-dot" />
            ABUJA'S LOCAL SERVICE MARKETPLACE
          </div>

          <h1>
            Your home deserves
            <span> expert care.</span>
            <span className="af-heading-accent">We'll help fix it.</span>
          </h1>

          <p className="af-hero-description">
            From electrical repairs and solar installations to plumbing,
            CCTV and air conditioning. Find the service you need and
            connect with technicians across Abuja, FCT.
          </p>

          <div className="af-hero-buttons">
            <a href="/request-service" className="af-button-primary">
              Request a technician <span>→</span>
            </a>
            <a href="/technicians" className="af-button-outline">
              Explore technicians
            </a>
          </div>

          <div className="af-hero-points">
            <span>✓ Easy booking</span>
            <span>✓ Multiple services</span>
            <span>✓ Abuja coverage</span>
          </div>
        </div>

        <div className="af-hero-art">
          <div className="af-art-glow" />
          <div className="af-art-orbit" />

          <div className="af-feature-card">
            <div className="af-feature-header">
              <div className="af-mini-logo">A</div>
              <div>
                <strong>AbujaFix</strong>
                <small>Your service connection</small>
              </div>
              <span className="af-online">● Online</span>
            </div>

            <div className="af-tool-icon">🛠️</div>
            <h3>Let's get it fixed.</h3>
            <p>Professional services for your home and business.</p>

            <div className="af-feature-row">
              <span>⚡</span>
              <div><strong>Electrical</strong><small>Repairs & installation</small></div>
              <b>✓</b>
            </div>
            <div className="af-feature-row">
              <span>☀️</span>
              <div><strong>Solar & Inverters</strong><small>Power solutions</small></div>
              <b>✓</b>
            </div>
            <div className="af-feature-row">
              <span>📹</span>
              <div><strong>CCTV & Security</strong><small>Safety systems</small></div>
              <b>✓</b>
            </div>
          </div>

          <div className="af-floating-card">
            <span>✓</span>
            <div>
              <strong>Need help?</strong>
              <small>Start with AbujaFix</small>
            </div>
          </div>
        </div>
      </section>

      <section className="af-trust-strip">
        <div><strong>6+</strong><span>Service categories</span></div>
        <div><strong>Abuja</strong><span>Our service area</span></div>
        <div><strong>Simple</strong><span>Service requests</span></div>
        <div><strong>One place</strong><span>Multiple solutions</span></div>
      </section>

      <section className="af-section" id="services">
        <div className="af-section-heading">
          <div>
            <span className="af-kicker">WHAT WE CAN HELP WITH</span>
            <h2>Services for every need.</h2>
            <p>Find the right service for your home or business.</p>
          </div>
          <a href="/request-service" className="af-inline-link">
            View all services →
          </a>
        </div>

        <div className="af-service-grid">
          {services.map((service) => (
            <a href="/request-service" className="af-service-card" key={service.name}>
              <div className="af-service-top">
                <span className="af-service-icon">{service.icon}</span>
                <span className="af-service-number">{service.number}</span>
              </div>
              <h3>{service.name}</h3>
              <p>{service.desc}</p>
              <span className="af-service-link">Request this service <b>↗</b></span>
            </a>
          ))}
        </div>
      </section>

      <section className="af-how" id="how">
        <div className="af-how-intro">
          <span className="af-kicker">HOW ABUJAFIX WORKS</span>
          <h2>Getting help has never felt this simple.</h2>
          <p>
            Tell us what you need. Submit your request and follow
            its progress through AbujaFix.
          </p>
          <a href="/request-service" className="af-button-primary">
            Start a request →
          </a>
        </div>

        <div className="af-steps">
          <article className="af-step">
            <span className="af-step-number">01</span>
            <div className="af-step-icon">⌕</div>
            <h3>Choose your service</h3>
            <p>Select the type of technical help you need.</p>
          </article>
          <article className="af-step">
            <span className="af-step-number">02</span>
            <div className="af-step-icon">✎</div>
            <h3>Send your request</h3>
            <p>Describe the problem and provide your location.</p>
          </article>
          <article className="af-step">
            <span className="af-step-number">03</span>
            <div className="af-step-icon">✓</div>
            <h3>Follow your job</h3>
            <p>Track your request and connect with a technician.</p>
          </article>
        </div>
      </section>

      <section className="af-why">
        <div className="af-why-art">
          <div className="af-why-emoji">🏡</div>
          <div className="af-why-caption">
            <span>THE ABUJAFIX DIFFERENCE</span>
            <strong>One place. Many solutions.</strong>
          </div>
        </div>

        <div className="af-why-content">
          <span className="af-kicker">WHY CHOOSE ABUJAFIX?</span>
          <h2>Less searching. More solving.</h2>
          <p>
            Finding someone to fix a problem should not be stressful.
            AbujaFix brings different technical service categories
            together in one convenient place.
          </p>

          <div className="af-benefit">
            <span>✓</span>
            <div><strong>Convenient service requests</strong><small>Submit your request without unnecessary complications.</small></div>
          </div>
          <div className="af-benefit">
            <span>✓</span>
            <div><strong>Different technical services</strong><small>Explore several service categories in one marketplace.</small></div>
          </div>
          <div className="af-benefit">
            <span>✓</span>
            <div><strong>Job tracking</strong><small>Follow the progress of your submitted service requests.</small></div>
          </div>
          <div className="af-benefit">
            <span>✓</span>
            <div><strong>Technician opportunities</strong><small>Technicians can register and apply to join the platform.</small></div>
          </div>
        </div>
      </section>

      <section className="af-technician-banner">
        <div>
          <span className="af-kicker">ARE YOU A SERVICE PROFESSIONAL?</span>
          <h2>Grow your service business with AbujaFix.</h2>
          <p>Apply to join our technician network and connect with service opportunities.</p>
        </div>
        <a href="/technician-register" className="af-button-light">
          Become a technician →
        </a>
      </section>

      <section className="af-cta">
        <span className="af-kicker">YOUR NEXT FIX STARTS HERE</span>
        <h2>Ready to get that problem solved?</h2>
        <p>Tell us what needs fixing. Let's take it from there.</p>
        <a href="/request-service" className="af-button-primary">
          Request a technician →
        </a>
      </section>

      <section className="af-booking" id="booking">
        <div className="af-booking-intro">
          <span className="af-kicker">DIRECT BOOKING</span>
          <h2>What needs fixing today?</h2>
          <p>
            Share a few details about your service request.
            Your booking information will open in WhatsApp
            for you to send.
          </p>
          <div className="af-booking-promise">
            <span>✓</span> Simple booking through WhatsApp
          </div>
          <div className="af-contact-note">
            <strong>AbujaFix</strong>
            <span>Serving homes and businesses across Abuja, FCT.</span>
          </div>
        </div>

        <form className="af-form" onSubmit={handleBooking}>
          <div className="af-form-heading">
            <h3>Request a service</h3>
            <p>Enter your details below.</p>
          </div>

          <label htmlFor="booking-name">Your name</label>
          <input id="booking-name" name="name" placeholder="Enter your full name" required />

          <label htmlFor="booking-phone">Phone number</label>
          <input id="booking-phone" name="phone" type="tel" placeholder="Your WhatsApp number" required />

          <label htmlFor="booking-service">Service needed</label>
          <select id="booking-service" name="service" required defaultValue="">
            <option value="" disabled>Choose a service</option>
            {services.map((service) => (
              <option key={service.name} value={service.name}>{service.name}</option>
            ))}
          </select>

          <label htmlFor="booking-location">Your area in Abuja</label>
          <input id="booking-location" name="location" placeholder="e.g. Gwarinpa, Wuse, Lugbe" required />

          <label htmlFor="booking-message">Describe the problem</label>
          <textarea id="booking-message" name="message" rows={4} placeholder="Tell us what needs fixing..." />

          <button type="submit">Continue to WhatsApp <span>→</span></button>
          <small>Your message will be prepared for you to review and send.</small>
        </form>
      </section>

      <footer className="af-footer">
        <div className="af-footer-main">
          <div className="af-footer-brand">
            <a href="/" className="af-logo af-footer-logo">
              <span className="af-logo-icon">A</span>
              <span>Abuja<span>Fix</span></span>
            </a>
            <p>Find Trusted Technicians. Fix It Fast.</p>
            <small>Connecting homes and businesses with technical services across Abuja, FCT.</small>
          </div>

          <div className="af-footer-links">
            <strong>Explore</strong>
            <a href="#services">Our services</a>
            <a href="#how">How it works</a>
            <a href="/technicians">Find a technician</a>
          </div>

          <div className="af-footer-links">
            <strong>Customers</strong>
            <a href="/request-service">Request a service</a>
            <a href="/track-job">Track my job</a>
            <a href="/customer-login">Customer login</a>
          </div>

          <div className="af-footer-links">
            <strong>Technicians</strong>
            <a href="/technician-login">Technician login</a>
            <a href="/technician-register">Join AbujaFix</a>
          </div>
        </div>

        <div className="af-footer-bottom">
          <span>© 2026 AbujaFix. All rights reserved.</span>
          <span>Built to make getting things fixed easier.</span>
        </div>
      </footer>

      <style jsx>{`
        .af-home {
          --navy: #102c4b;
          --blue: #174d7d;
          --orange: #f28b28;
          --muted: #718198;
          color: var(--navy);
          background: #fff;
          font-family: Arial, Helvetica, sans-serif;
          overflow: hidden;
        }
        .af-home * { box-sizing: border-box; }
        .af-nav {
          min-height: 82px; padding: 0 7%;
          display: flex; align-items: center; justify-content: space-between;
          gap: 25px; background: #fff; border-bottom: 1px solid #edf1f5;
        }
        .af-logo {
          display: inline-flex; align-items: center; gap: 10px;
          color: var(--navy); text-decoration: none;
          font-size: 24px; font-weight: 900; white-space: nowrap;
        }
        .af-logo > span:last-child > span { color: var(--orange); }
        .af-logo-icon, .af-mini-logo {
          display: grid; place-items: center; background: var(--orange);
          color: white; font-weight: 900; border-radius: 11px;
        }
        .af-logo-icon { width: 41px; height: 41px; font-size: 23px; }
        .af-nav-links { display: flex; align-items: center; gap: 25px; }
        .af-nav-links a {
          color: #53647a; text-decoration: none; font-size: 12px;
          font-weight: 700; white-space: nowrap; transition: .2s;
        }
        .af-nav-links a:hover, .af-footer-links a:hover { color: var(--orange); }
        .af-nav-cta, .af-button-primary, .af-button-outline, .af-button-light {
          display: inline-flex; justify-content: center; align-items: center;
          gap: 13px; padding: 15px 21px; border-radius: 8px;
          font-size: 12px; font-weight: 800; text-decoration: none;
          transition: .2s ease; white-space: nowrap;
        }
        .af-nav-cta, .af-button-primary {
          color: white; background: var(--orange);
          box-shadow: 0 7px 18px #f28b2830;
        }
        .af-nav-cta:hover, .af-button-primary:hover {
          background: #dc7517; transform: translateY(-2px);
        }
        .af-hero {
          padding: 78px 8%; min-height: 590px;
          display: grid; grid-template-columns: 1.05fr .95fr;
          align-items: center; gap: 45px;
          background: linear-gradient(120deg,#f2f7fd 0%,#fff 60%,#edf4fc 100%);
        }
        .af-hero-content { max-width: 620px; }
        .af-eyebrow, .af-kicker {
          color: #27659c; font-size: 10px; font-weight: 900;
          letter-spacing: 1.7px;
        }
        .af-eyebrow { display: flex; align-items: center; gap: 9px; }
        .af-live-dot { width: 8px; height: 8px; background: #27a36a; border-radius: 50%; }
        .af-hero h1 {
          color: var(--navy); font-size: clamp(43px,5.3vw,68px);
          letter-spacing: -2.8px; line-height: 1.08; margin: 24px 0;
        }
        .af-hero h1 span { display: block; }
        .af-hero h1 .af-heading-accent { color: var(--orange); }
        .af-hero-description {
          max-width: 540px; color: var(--muted); font-size: 15px;
          line-height: 1.9; margin-bottom: 28px;
        }
        .af-hero-buttons { display: flex; flex-wrap: wrap; gap: 12px; }
        .af-button-outline {
          color: var(--blue); border: 1px solid #cbd9e8; background: white;
        }
        .af-button-outline:hover { background: #edf4fb; }
        .af-hero-points { display: flex; flex-wrap: wrap; gap: 19px; margin-top: 32px; }
        .af-hero-points span { color: #718198; font-size: 10px; font-weight: 700; }
        .af-hero-points span::first-letter { color: #239b68; }
        .af-hero-art {
          min-height: 430px; position: relative;
          display: flex; align-items: center; justify-content: center;
        }
        .af-art-glow {
          position: absolute; width: 350px; height: 350px;
          border-radius: 50%; background: #dceafb;
        }
        .af-art-orbit {
          position: absolute; width: 420px; height: 420px;
          border: 1px solid #c8dced; border-radius: 50%;
        }
        .af-feature-card {
          position: relative; z-index: 1; width: min(370px,90%);
          padding: 23px; background: white; border-radius: 19px;
          box-shadow: 0 25px 75px #173b641f;
        }
        .af-feature-header { display: flex; align-items: center; gap: 10px; border-bottom: 1px solid #edf1f5; padding-bottom: 15px; }
        .af-mini-logo { width: 36px; height: 36px; font-size: 19px; }
        .af-feature-header strong, .af-feature-header small { display: block; }
        .af-feature-header strong { font-size: 13px; color: var(--navy); }
        .af-feature-header small { color: #96a3b2; font-size: 9px; margin-top: 4px; }
        .af-online { margin-left: auto; color: #269968; font-size: 9px; }
        .af-tool-icon { text-align: center; font-size: 45px; margin-top: 19px; }
        .af-feature-card h3 { text-align: center; font-size: 18px; margin: 9px 0 5px; }
        .af-feature-card > p { text-align: center; font-size: 11px; color: #8b98a8; margin: 0 0 17px; }
        .af-feature-row { display: flex; align-items: center; gap: 11px; padding: 12px 0; border-top: 1px solid #edf1f5; }
        .af-feature-row > span { font-size: 21px; }
        .af-feature-row strong, .af-feature-row small { display: block; }
        .af-feature-row strong { font-size: 10px; color: #344c67; }
        .af-feature-row small { font-size: 9px; color: #98a4b2; margin-top: 4px; }
        .af-feature-row > b { margin-left: auto; color: #299967; }
        .af-floating-card {
          position: absolute; z-index: 2; right: -5px; bottom: 25px;
          display: flex; align-items: center; gap: 11px;
          padding: 14px 17px; background: white; border-radius: 11px;
          box-shadow: 0 12px 35px #173b641f;
        }
        .af-floating-card > span {
          width: 32px; height: 32px; display: grid; place-items: center;
          color: #259765; background: #e8f7ef; border-radius: 50%;
        }
        .af-floating-card strong, .af-floating-card small { display: block; }
        .af-floating-card strong { font-size: 10px; }
        .af-floating-card small { color: #8d9aaa; font-size: 9px; margin-top: 4px; }
        .af-trust-strip {
          padding: 27px 9%; display: grid; grid-template-columns: repeat(4,1fr);
          background: #12385e; color: white; gap: 20px;
        }
        .af-trust-strip div { display: flex; flex-direction: column; gap: 5px; text-align: center; }
        .af-trust-strip strong { color: #ffad58; font-size: 20px; }
        .af-trust-strip span { color: #c5d4e4; font-size: 10px; }
        .af-section { padding: 85px 8%; }
        .af-section-heading { display: flex; align-items: end; justify-content: space-between; gap: 20px; margin-bottom: 32px; }
        .af-section-heading h2, .af-how h2, .af-why h2 {
          color: var(--navy); font-size: 34px; letter-spacing: -1px; margin: 12px 0;
        }
        .af-section-heading p, .af-how-intro > p, .af-why-content > p {
          color: #8190a2; font-size: 12px; line-height: 1.8;
        }
        .af-inline-link { color: #2367a5; font-size: 11px; font-weight: 800; text-decoration: none; white-space: nowrap; }
        .af-service-grid { display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); gap: 17px; }
        .af-service-card {
          display: block; padding: 24px; background: white;
          border: 1px solid #e8edf3; border-radius: 13px;
          text-decoration: none; transition: .22s ease;
        }
        .af-service-card:hover {
          transform: translateY(-5px); border-color: #b9cfe5;
          box-shadow: 0 15px 35px #173b6410;
        }
        .af-service-top { display: flex; justify-content: space-between; align-items: center; }
        .af-service-icon {
          width: 51px; height: 51px; display: grid; place-items: center;
          background: #eff5fc; border-radius: 13px; font-size: 25px;
        }
        .af-service-number { color: #cbd6e2; font-weight: 900; font-size: 13px; }
        .af-service-card h3 { color: #234362; font-size: 15px; margin: 20px 0 8px; }
        .af-service-card p { color: #8492a3; font-size: 11px; line-height: 1.7; min-height: 35px; }
        .af-service-link { display: inline-block; color: #2869a8; font-size: 10px; font-weight: 800; margin-top: 13px; }
        .af-service-link b { margin-left: 5px; }
        .af-how {
          padding: 80px 8%; display: grid; grid-template-columns: .8fr 1.2fr;
          align-items: center; gap: 45px; background: #f3f7fc;
        }
        .af-how h2 { line-height: 1.2; max-width: 390px; }
        .af-how-intro > p { max-width: 380px; margin-bottom: 25px; }
        .af-steps { display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); gap: 13px; }
        .af-step { background: white; border: 1px solid #e7edf4; border-radius: 12px; padding: 19px; min-height: 225px; }
        .af-step-number { color: #c5d4e4; font-size: 12px; font-weight: 900; }
        .af-step-icon {
          width: 42px; height: 42px; display: grid; place-items: center;
          background: #edf4fc; color: #2769a8; border-radius: 11px;
          font-size: 21px; margin: 18px 0;
        }
        .af-step h3 { color: #294765; font-size: 12px; margin: 0 0 9px; }
        .af-step p { color: #8795a6; font-size: 10px; line-height: 1.7; }
        .af-why {
          padding: 85px 8%; display: grid; grid-template-columns: .9fr 1.1fr;
          gap: 75px; align-items: center;
        }
        .af-why-art {
          min-height: 340px; position: relative; display: grid; place-items: center;
          border-radius: 19px; background: linear-gradient(140deg,#dceafb,#f2f7fc);
        }
        .af-why-emoji { font-size: 125px; }
        .af-why-caption {
          position: absolute; left: 23px; right: 23px; bottom: 22px;
          padding: 18px; background: white; border-radius: 11px;
          box-shadow: 0 10px 30px #173b6410;
        }
        .af-why-caption span, .af-why-caption strong { display: block; }
        .af-why-caption span { color: #8b99a8; font-size: 9px; letter-spacing: 1px; }
        .af-why-caption strong { color: #20456d; font-size: 14px; margin-top: 7px; }
        .af-why h2 { line-height: 1.2; }
        .af-why-content > p { margin-bottom: 25px; }
        .af-benefit { display: flex; align-items: flex-start; gap: 12px; margin: 18px 0; }
        .af-benefit > span {
          flex-shrink: 0; width: 26px; height: 26px; display: grid;
          place-items: center; border-radius: 50%; background: #e8f7ef;
          color: #279766; font-size: 12px;
        }
        .af-benefit strong, .af-benefit small { display: block; }
        .af-benefit strong { color: #314b68; font-size: 12px; }
        .af-benefit small { color: #8997a7; font-size: 10px; margin-top: 5px; line-height: 1.6; }
        .af-technician-banner {
          padding: 43px 8%; background: #f2f6fb; display: flex;
          align-items: center; justify-content: space-between; gap: 25px;
        }
        .af-technician-banner h2 { color: #163c63; font-size: 25px; margin: 10px 0; }
        .af-technician-banner p { color: #7e8da0; font-size: 11px; line-height: 1.7; }
        .af-button-light { background: white; color: #1e5486; border: 1px solid #d7e2ee; }
        .af-button-light:hover { background: #e7f0fa; }
        .af-cta { padding: 70px 20px; text-align: center; background: #12385e; color: white; }
        .af-cta .af-kicker { color: #ffbd7b; }
        .af-cta h2 { font-size: 32px; margin: 14px 0 10px; }
        .af-cta p { color: #c9d8e8; font-size: 12px; margin-bottom: 25px; }
        .af-booking {
          padding: 85px 8%; display: grid; grid-template-columns: .85fr 1.15fr;
          gap: 70px; align-items: start; background: #f4f7fb;
        }
        .af-booking-intro h2 { color: var(--navy); font-size: 38px; line-height: 1.17; margin: 15px 0; }
        .af-booking-intro > p { color: #8190a2; font-size: 13px; line-height: 1.9; max-width: 370px; }
        .af-booking-promise { display: flex; align-items: center; gap: 10px; margin-top: 25px; color: #52708d; font-size: 11px; }
        .af-booking-promise span { color: #259968; font-weight: 900; }
        .af-contact-note { display: flex; flex-direction: column; gap: 6px; border-left: 3px solid var(--orange); padding-left: 13px; margin-top: 45px; }
        .af-contact-note strong { color: #21476e; font-size: 13px; }
        .af-contact-note span { color: #8492a3; font-size: 10px; }
        .af-form {
          padding: 30px; background: white; border: 1px solid #e5ecf3;
          border-radius: 15px; box-shadow: 0 12px 40px #173b6409;
        }
        .af-form-heading { margin-bottom: 23px; }
        .af-form-heading h3 { color: #1c4169; font-size: 20px; margin: 0 0 7px; }
        .af-form-heading p { color: #94a1af; font-size: 11px; }
        .af-form label { display: block; color: #405873; font-size: 11px; font-weight: 800; margin: 15px 0 7px; }
        .af-form input, .af-form select, .af-form textarea {
          width: 100%; padding: 13px; border: 1px solid #dce5ee;
          border-radius: 8px; background: #fff; color: #263f5c;
          font: inherit; font-size: 12px; outline: none;
        }
        .af-form input:focus, .af-form select:focus, .af-form textarea:focus {
          border-color: #4282bd; box-shadow: 0 0 0 3px #4282bd15;
        }
        .af-form textarea { resize: vertical; }
        .af-form button {
          width: 100%; display: flex; justify-content: center; gap: 12px;
          border: 0; border-radius: 8px; background: var(--orange);
          color: white; padding: 15px; margin-top: 20px;
          font-size: 12px; font-weight: 900; cursor: pointer; transition: .2s;
        }
        .af-form button:hover { background: #df7818; }
        .af-form > small { display: block; text-align: center; color: #96a3b1; font-size: 9px; margin-top: 13px; }
        .af-footer { padding: 55px 8% 20px; background: #102d4e; color: white; }
        .af-footer-main { display: grid; grid-template-columns: 1.5fr 1fr 1fr 1fr; gap: 35px; padding-bottom: 40px; }
        .af-footer-logo { color: white; }
        .af-footer-brand p { color: #d0ddeb; font-size: 12px; margin-top: 18px; }
        .af-footer-brand small { display: block; color: #92a9c2; font-size: 10px; line-height: 1.7; max-width: 240px; }
        .af-footer-links { display: flex; flex-direction: column; gap: 14px; }
        .af-footer-links strong { color: white; font-size: 12px; margin-bottom: 5px; }
        .af-footer-links a { color: #b3c5d9; text-decoration: none; font-size: 10px; }
        .af-footer-bottom {
          border-top: 1px solid #294663; padding-top: 20px;
          display: flex; justify-content: space-between; gap: 15px;
          color: #91a9c2; font-size: 10px;
        }

        @media(max-width:1050px) {
          .af-nav { padding: 0 4%; }
          .af-nav-links { gap: 12px; }
          .af-nav-links a { font-size: 10px; }
          .af-hero, .af-section, .af-how, .af-why, .af-booking { padding-left: 5%; padding-right: 5%; }
          .af-how { grid-template-columns: 1fr; }
          .af-why { gap: 40px; }
        }
        @media(max-width:760px) {
          .af-nav { padding: 15px 5%; flex-wrap: wrap; gap: 14px; }
          .af-nav-links { order: 3; width: 100%; overflow-x: auto; padding: 7px 0; }
          .af-nav-links a { font-size: 10px; }
          .af-nav-cta { padding: 11px 13px; font-size: 10px; }
          .af-hero { padding-top: 55px; padding-bottom: 55px; grid-template-columns: 1fr; gap: 30px; }
          .af-hero h1 { font-size: 47px; }
          .af-hero-art { min-height: 400px; }
          .af-service-grid { grid-template-columns: repeat(2,minmax(0,1fr)); }
          .af-steps { grid-template-columns: 1fr; }
          .af-step { min-height: auto; }
          .af-why { grid-template-columns: 1fr; }
          .af-booking { grid-template-columns: 1fr; gap: 30px; }
          .af-footer-main { grid-template-columns: repeat(2,minmax(0,1fr)); }
          .af-technician-banner { align-items: flex-start; flex-direction: column; }
        }
        @media(max-width:480px) {
          .af-hero h1 { font-size: 39px; letter-spacing: -1.5px; }
          .af-hero-description { font-size: 13px; }
          .af-hero-points { gap: 12px; }
          .af-hero-points span { font-size: 9px; }
          .af-hero-art { min-height: 350px; }
          .af-art-glow { width: 285px; height: 285px; }
          .af-art-orbit { width: 330px; height: 330px; }
          .af-feature-card { padding: 17px; }
          .af-floating-card { right: 0; bottom: 2px; }
          .af-trust-strip { grid-template-columns: repeat(2,1fr); padding: 24px 6%; }
          .af-section, .af-how, .af-why, .af-booking { padding-top: 60px; padding-bottom: 60px; }
          .af-section-heading { align-items: flex-start; flex-direction: column; }
          .af-section-heading h2, .af-how h2, .af-why h2 { font-size: 28px; }
          .af-service-grid { grid-template-columns: 1fr; }
          .af-service-card p { min-height: 0; }
          .af-why-art { min-height: 280px; }
          .af-booking-intro h2 { font-size: 31px; }
          .af-form { padding: 20px; }
          .af-cta h2 { font-size: 27px; }
          .af-technician-banner h2 { font-size: 22px; }
          .af-footer-main { grid-template-columns: repeat(2,minmax(0,1fr)); gap: 28px 15px; }
          .af-footer-bottom { flex-direction: column; line-height: 1.6; }
        }
      `}</style>
    </main>
  );
}
