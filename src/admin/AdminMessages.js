import { useState } from "react";
import api, { getApiErrorMessage } from "../services/api";
import { maskEmail } from "../utils/maskContactDetails";

export default function AdminMessages({ customers }) {
  const [recipient, setRecipient] = useState("");
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [sending, setSending] = useState(false);

  const sendMessage = async (event) => {
    event.preventDefault();
    setError("");
    setNotice("");
    setSending(true);
    try {
      const { data } = await api.post("/api/admin/notifications", {
        title,
        message,
        broadcast: recipient === "all",
        user_id: recipient === "all" ? null : Number(recipient),
      });
      setNotice(`Message sent to ${data.sent_count} customer${data.sent_count === 1 ? "" : "s"}.`);
      setTitle("");
      setMessage("");
    } catch (sendError) {
      setError(getApiErrorMessage(sendError, "Could not send this message."));
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="admin-section-surface">
      <div className="admin-section-header">
        <div>
          <h2>Send a customer notification</h2>
          <p>Messages appear in the selected customers’ Notifications page.</p>
        </div>
      </div>
      {error && <p role="alert" className="admin-alert admin-alert-error">{error}</p>}
      {notice && <p role="status" className="admin-toast">{notice}</p>}
      <form className="admin-category-form" onSubmit={sendMessage}>
        <label className="admin-field">
          Recipient
          <select value={recipient} onChange={(event) => setRecipient(event.target.value)} required>
            <option value="">Select a customer</option>
            {customers.map((customer) => (
              <option key={customer.id} value={customer.id}>
                {customer.name} ({maskEmail(customer.email)})
              </option>
            ))}
            <option value="all">All active customers</option>
          </select>
        </label>
        <label className="admin-field">
          Notification title
          <input value={title} onChange={(event) => setTitle(event.target.value)} required maxLength={150} />
        </label>
        <label className="admin-field">
          Message
          <textarea value={message} onChange={(event) => setMessage(event.target.value)} required maxLength={2000} rows={5} />
        </label>
        <button className="admin-primary-btn" type="submit" disabled={sending || !customers.length}>
          {sending ? "Sending..." : "Send notification"}
        </button>
      </form>
    </section>
  );
}
