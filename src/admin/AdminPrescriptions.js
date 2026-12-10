import { useCallback, useEffect, useState } from "react";
import api, { getApiErrorMessage } from "../services/api";
import "./AdminWorkflow.css";
import { maskEmail } from "../utils/maskContactDetails";

export default function AdminPrescriptions({ products = [] }) {
  const [prescriptions, setPrescriptions] = useState([]);
  const [selectedProducts, setSelectedProducts] = useState({});
  const [verified, setVerified] = useState({});
  const [messages, setMessages] = useState({});
  const [preview, setPreview] = useState(null);
  const [videoPreview, setVideoPreview] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadPrescriptions = useCallback(async () => {
    setError("");
    try {
      const { data } = await api.get("/api/admin/prescriptions");
      setPrescriptions(data);
    } catch (loadError) {
      setError(getApiErrorMessage(loadError, "Unable to load prescription uploads."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPrescriptions();
  }, [loadPrescriptions]);

  useEffect(() => () => {
    if (preview?.url) URL.revokeObjectURL(preview.url);
    if (videoPreview?.url) URL.revokeObjectURL(videoPreview.url);
  }, [preview, videoPreview]);

  const openFile = async (prescription) => {
    setError("");
    try {
      const response = await api.get(
        `/api/admin/prescriptions/${prescription.id}/file`,
        { responseType: "blob" }
      );
      if (preview?.url) URL.revokeObjectURL(preview.url);
      setPreview({
        filename: prescription.filename,
        url: URL.createObjectURL(response.data),
      });
    } catch (fileError) {
      setError(getApiErrorMessage(fileError, "Unable to open this prescription file."));
    }
  };

  const openVideoProof = async (prescription) => {
    setError("");
    try {
      const response = await api.get(`/api/admin/prescriptions/${prescription.id}/video-proof`, { responseType: "blob" });
      setVideoPreview((current) => {
        if (current?.url) URL.revokeObjectURL(current.url);
        return { filename: prescription.video_proof_filename || "Video proof", url: URL.createObjectURL(response.data) };
      });
    } catch (videoError) {
      setError(getApiErrorMessage(videoError, "Unable to open the video proof."));
    }
  };

  const sendRecommendations = async (prescription) => {
    const productIds = selectedProducts[prescription.id] || [];
    if (!verified[prescription.id]) {
      setError("Confirm pharmacist verification before sending recommendations.");
      return;
    }
    if (!productIds.length) {
      setError("Select at least one product to recommend.");
      return;
    }

    setBusyId(prescription.id);
    setError("");
    setNotice("");
    try {
      await api.post(
        `/api/admin/prescriptions/${prescription.id}/recommendations`,
        {
          product_ids: productIds.map(Number),
          pharmacist_verified: true,
          message: messages[prescription.id] || "",
        }
      );
      setNotice(`Verified recommendations sent to ${prescription.customer_name}.`);
      setVerified((current) => ({ ...current, [prescription.id]: false }));
      setSelectedProducts((current) => ({ ...current, [prescription.id]: [] }));
      await loadPrescriptions();
    } catch (sendError) {
      setError(getApiErrorMessage(sendError, "Unable to send product recommendations."));
    } finally {
      setBusyId(null);
    }
  };

  const updateProductSelection = (prescriptionId, event) => {
    const selected = Array.from(event.target.selectedOptions, (option) => option.value);
    setSelectedProducts((current) => ({ ...current, [prescriptionId]: selected }));
  };

  return (
    <section className="admin-section-surface">
      <div className="admin-section-header">
        <div>
          <h2>Prescription review</h2>
          <p>OCR is performed locally. Review the original document and confirm every product match before sending recommendations.</p>
        </div>
      </div>
      {error && <p role="alert" className="admin-alert admin-alert-error">{error}</p>}
      {notice && <p role="status" className="admin-toast">{notice}</p>}
      {loading ? (
        <p className="admin-loading">Loading prescription uploads...</p>
      ) : !prescriptions.length && !error ? (
        <p className="admin-empty">No prescriptions have been uploaded.</p>
      ) : prescriptions.map((prescription) => (
        <article className="admin-prescription-card" key={prescription.id}>
          <header>
            <div>
              <strong>{prescription.customer_name}</strong>
              <small>{maskEmail(prescription.customer_email)} · {prescription.filename}</small>
            </div>
            <span className={`admin-status ${prescription.reviewed_at ? "active" : "pending"}`}>
              {prescription.reviewed_at ? "Recommendations sent" : "Needs review"}
            </span>
          </header>
          <p><strong>OCR status:</strong> {prescription.ocr_status}</p>
          <div className="admin-prescription-evidence-actions">
            <button className="admin-secondary-btn" type="button" onClick={() => openFile(prescription)}>
              Open original prescription
            </button>
            {prescription.has_video_proof && <button className="admin-secondary-btn" type="button" onClick={() => openVideoProof(prescription)}>
              View video proof
            </button>}
          </div>
          <h3>Text extracted on this server</h3>
          <pre className="admin-ocr-text">
            {prescription.ocr_text || "Text could not be extracted. Review the original document manually."}
          </pre>
          <label className="admin-field">
            Catalog products verified for this prescription
            <select
              multiple
              value={selectedProducts[prescription.id] || []}
              onChange={(event) => updateProductSelection(prescription.id, event)}
              size={Math.min(8, Math.max(3, products.length))}
            >
              {products.filter((product) => product.is_active).map((product) => (
                <option key={product.id} value={product.id}>{product.name}</option>
              ))}
            </select>
          </label>
          <label className="admin-field">
            Optional note to customer
            <textarea
              value={messages[prescription.id] || ""}
              onChange={(event) => setMessages((current) => ({ ...current, [prescription.id]: event.target.value }))}
              maxLength={1500}
              rows={3}
            />
          </label>
          <label className="admin-prescription-confirm">
            <input
              type="checkbox"
              checked={Boolean(verified[prescription.id])}
              onChange={(event) => setVerified((current) => ({ ...current, [prescription.id]: event.target.checked }))}
            />
            I am an authorized pharmacist and have verified the prescription and each selected product.
          </label>
          <button
            className="admin-primary-btn"
            type="button"
            disabled={busyId === prescription.id}
            onClick={() => sendRecommendations(prescription)}
          >
            {busyId === prescription.id ? "Sending..." : "Send product recommendations"}
          </button>
        </article>
      ))}
      {videoPreview && (
        <div className="admin-modal-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) { URL.revokeObjectURL(videoPreview.url); setVideoPreview(null); }
        }}>
          <section className="admin-product-modal admin-prescription-preview" role="dialog" aria-modal="true" aria-label={`Video proof: ${videoPreview.filename}`}>
            <header><div><h2>{videoPreview.filename}</h2></div><button className="admin-icon-btn" onClick={() => { URL.revokeObjectURL(videoPreview.url); setVideoPreview(null); }} aria-label="Close video">×</button></header>
            <video controls playsInline src={videoPreview.url} style={{ width: "100%", maxHeight: "70vh" }}>Your browser cannot play this video.</video>
          </section>
        </div>
      )}
      {preview && (
        <div className="admin-modal-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setPreview(null);
        }}>
          <section className="admin-product-modal admin-prescription-preview" role="dialog" aria-modal="true" aria-label={`Prescription: ${preview.filename}`}>
            <header>
              <div><h2>{preview.filename}</h2></div>
              <button className="admin-icon-btn" onClick={() => setPreview(null)} aria-label="Close document">×</button>
            </header>
            <iframe title={`Prescription document ${preview.filename}`} src={preview.url} />
          </section>
        </div>
      )}
    </section>
  );
}
