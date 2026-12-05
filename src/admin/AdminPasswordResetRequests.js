import { useCallback, useEffect, useState } from "react";
import api, { getApiErrorMessage } from "../services/api";
import { maskEmail } from "../utils/maskContactDetails";

export default function AdminPasswordResetRequests() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadRequests = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get("/api/admin/password-reset-requests");
      setRequests(Array.isArray(data) ? data : []);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, "Could not load password reset requests."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  const reviewRequest = async (request, decision) => {
    setProcessingId(request.id);
    setError("");
    setNotice("");
    try {
      const { data } = await api.post(
        `/api/admin/password-reset-requests/${request.id}/${decision}`
      );
      setNotice(data.message);
      setRequests((current) => current.filter((item) => item.id !== request.id));
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, "Could not review this request."));
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <section className="admin-section-surface">
      <div className="admin-section-header">
        <div>
          <h2>Password reset approvals</h2>
          <p>Approve a request to email a one-time code to the customer. Customers set their own new password; admins never see passwords or OTPs.</p>
        </div>
        <button className="admin-secondary-btn" type="button" onClick={loadRequests} disabled={loading}>
          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </div>
      <div style={{ padding: 20 }}>
        {error && <p className="admin-alert admin-alert-error" role="alert">{error}</p>}
        {notice && <p className="admin-toast" role="status">{notice}</p>}
        {loading ? (
          <p role="status">Loading reset requests...</p>
        ) : requests.length === 0 ? (
          <p>No pending password reset requests.</p>
        ) : (
          <div className="admin-table-scroll">
            <table className="admin-table">
              <thead>
                <tr><th>Customer</th><th>Email</th><th>Requested</th><th>Actions</th></tr>
              </thead>
              <tbody>
                {requests.map((request) => (
                  <tr key={request.id}>
                    <td>{request.name}</td>
                    <td>{maskEmail(request.email)}</td>
                    <td>{new Date(request.requested_at).toLocaleString()}</td>
                    <td>
                      <div className="admin-row-actions admin-password-reset-actions">
                        <button
                          type="button"
                          onClick={() => reviewRequest(request, "approve")}
                          aria-label={`Approve and email reset code to ${request.name}`}
                          disabled={processingId === request.id}
                        >
                          {processingId === request.id ? "Sending email..." : "Approve & send reset code"}
                        </button>
                        <button
                          type="button"
                          className="danger"
                          onClick={() => reviewRequest(request, "reject")}
                          aria-label={`Reject reset request from ${request.name}`}
                          disabled={processingId === request.id}
                        >
                          Reject
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
