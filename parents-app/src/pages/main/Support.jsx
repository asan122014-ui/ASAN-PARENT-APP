import { useState } from "react";
import { ArrowLeft, ChevronRight, Clock, HelpCircle, Mail, MessageCircle, Phone, Send } from "lucide-react";
import ParentLegalModal from "../../components/ParentLegalModal";
import "./ParentSupport.css";

const SUPPORT_PHONE =
  "+918309649713";

const SUPPORT_PHONE_DISPLAY =
  "+91 83096 49713";

const SUPPORT_EMAIL =
  "info.asanrides@gmail.com";

const faqs = [
  {
    question:
      "I cannot see the live ride. What should I do?",

    answer:
      "Make sure a driver is linked and that an active ride has started. Live tracking appears when ride data is available.",
  },

  {
    question:
      "Why am I not receiving ride notifications?",

    answer:
      "Check that notifications are allowed for the app and that you are signed in to the correct Parent account.",
  },

  {
    question:
      "How can I change my linked driver?",

    answer:
      "Driver assignment is managed through the app's driver-linking flow. Contact support if you need help with an existing assignment.",
  },
];


function Support({ setTab, setPreviousTab }) {
  const [message, setMessage] = useState("");
  const [showRefund, setShowRefund] = useState(false);
  const [showDraft, setShowDraft] = useState(false);
  const [activeFaq, setActiveFaq] = useState(null);

  function goBack() {
    setPreviousTab?.("profile");
    setTab?.("profile");
  }

  const emailDraft = message.trim()
    ? `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("AsanRides Support Request")}&body=${encodeURIComponent(message.trim())}`
    : null;

  return (
    <div className="parent-support">
      <div className="parent-support__shell">
        <header className="parent-support__header">
          <button type="button" className="parent-support__back" onClick={goBack} aria-label="Back to Profile">
            <ArrowLeft size={20} aria-hidden="true" />
          </button>
          <h1>Help &amp; support</h1>
          <p>Get help with rides, notifications or your Parent account.</p>
        </header>

        <main>
          <section className="parent-support__section" aria-labelledby="support-contact-title">
            <h2 id="support-contact-title">Contact support</h2>
            <div className="parent-support__card">
              <a className="parent-support__row" href={`tel:${SUPPORT_PHONE}`}>
                <RowContents icon={Phone} title="Call support" subtitle={SUPPORT_PHONE_DISPLAY} />
              </a>
              <a className="parent-support__row" href={`mailto:${SUPPORT_EMAIL}`}>
                <RowContents icon={Mail} title="Email support" subtitle={SUPPORT_EMAIL} />
              </a>
              <button type="button" className="parent-support__row" aria-expanded={showDraft}
                aria-controls="support-draft" onClick={() => setShowDraft((open) => !open)}>
                <RowContents icon={MessageCircle} title="Draft an email" subtitle="Write your message here before opening your email app" />
              </button>
              <div id="support-draft" hidden={!showDraft} className="parent-support__draft">
                <label htmlFor="support-message">Describe your issue</label>
                <p id="support-draft-help">Don’t include passwords or verification codes.</p>
                <textarea id="support-message" rows={4} maxLength={500} value={message}
                  onChange={(event) => setMessage(event.target.value)}
                  aria-describedby="support-draft-help" placeholder="Tell us what happened…" />
                <p className="parent-support__counter">{message.length}/500</p>
                {emailDraft ? (
                  <a className="parent-support__compose" href={emailDraft}><Send size={16} aria-hidden="true" /> Open email draft</a>
                ) : (
                  <button className="parent-support__compose" type="button" disabled><Send size={16} aria-hidden="true" /> Open email draft</button>
                )}
                <p>You’ll review and send the message in your email app.</p>
              </div>
            </div>
          </section>

          <section className="parent-support__section" aria-labelledby="refund-support-title">
            <h2 id="refund-support-title">Payments and refunds</h2>
            <div className="parent-support__card">
              <button type="button" className="parent-support__row" onClick={() => setShowRefund(true)}>
                <RowContents icon={HelpCircle} title="Refund &amp; Cancellation Policy" subtitle="Review refund eligibility and processing times" />
              </button>
            </div>
          </section>
          {showRefund && <ParentLegalModal initialDocument="refund" requireAgreement={false} onClose={() => setShowRefund(false)} />}
          <section className="parent-support__section" aria-labelledby="support-faq-title">
            <h2 id="support-faq-title">Frequently asked questions</h2>
            <div className="parent-support__card">
              {faqs.map(({ question, answer }, index) => (
                <div className="parent-support__faq" key={question}>
                  <button className="parent-support__row" type="button" aria-expanded={activeFaq === index}
                    aria-controls={`support-faq-${index}`} onClick={() => setActiveFaq((current) => current === index ? null : index)}>
                    <RowContents icon={HelpCircle} title={question} />
                  </button>
                  <div className="parent-support__answer" id={`support-faq-${index}`} hidden={activeFaq !== index}><p>{answer}</p></div>
                </div>
              ))}
            </div>
          </section>

          <section className="parent-support__section" aria-labelledby="support-hours-title">
            <h2 id="support-hours-title">Support hours</h2>
            <dl className="parent-support__card parent-support__hours">
              <div><Clock size={16} aria-hidden="true" /><dt>Weekdays</dt><dd>9:00 AM to 9:00 PM</dd></div>
              <div><Clock size={16} aria-hidden="true" /><dt>Weekends</dt><dd>10:00 AM to 6:00 PM</dd></div>
            </dl>
          </section>
        </main>
      </div>
    </div>
  );
}

function RowContents(props) {
  const { icon: Icon, title, subtitle } = props;
  return (
    <>
      <span className="parent-support__icon" aria-hidden="true"><Icon size={18} /></span>
      <span className="parent-support__copy"><strong>{title}</strong>{subtitle && <small>{subtitle}</small>}</span>
      <ChevronRight size={17} className="parent-support__arrow" aria-hidden="true" />
    </>
  );
}

export default Support;
