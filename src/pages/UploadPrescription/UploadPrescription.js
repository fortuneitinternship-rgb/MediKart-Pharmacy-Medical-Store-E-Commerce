import React, { useEffect, useState } from "react";
import {
    FaFileMedical,
    FaUpload,
    FaTrash,
    FaCheckCircle,
} from "react-icons/fa";

import "./UploadPrescription.css";
import {
    getPrescriptions,
    uploadPrescription,
} from "../../api/submissionsApi";
import { getApiErrorMessage } from "../../services/api";

const UploadPrescription = () => {
    const [file, setFile] = useState(null);
    const [videoProof, setVideoProof] = useState(null);
    const [prescriptions, setPrescriptions] = useState([]);
    const [isUploading, setIsUploading] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        getPrescriptions()
            .then(setPrescriptions)
            .catch((loadError) => {
                setError(getApiErrorMessage(
                    loadError,
                    "Sign in to view and upload prescriptions."
                ));
            });
    }, []);

    const handleFileChange = (event) => {
        const selectedFiles = event.target.files;

        if (selectedFiles && selectedFiles.length > 0) {
            const selectedFile = selectedFiles[0];
            const allowedTypes = [
                "application/pdf",
                "image/jpeg",
                "image/png",
            ];

            if (!allowedTypes.includes(selectedFile.type)) {
                setError("Choose a PDF, JPEG, or PNG file.");
                setFile(null);
            } else if (selectedFile.size > 10 * 1024 * 1024) {
                setError("Prescription file must be 10 MB or smaller.");
                setFile(null);
            } else {
                setError("");
                setFile(selectedFile);
            }
        }
    };

    const removeFile = () => setFile(null);

    const handleVideoChange = (event) => {
        const selected = event.target.files?.[0];
        if (!selected) return;
        if (!["video/mp4", "video/webm"].includes(selected.type)) {
            setError("Choose an MP4 or WebM video.");
            setVideoProof(null);
        } else if (selected.size > 15 * 1024 * 1024) {
            setError("Video proof must be 15 MB or smaller.");
            setVideoProof(null);
        } else {
            setError("");
            setVideoProof(selected);
        }
    };

    const submitPrescription = async () => {
        if (!file || !videoProof) {
            window.alert("Please upload both the prescription and its video proof.");
            return;
        }

        setIsUploading(true);
        setError("");
        try {
            const savedPrescription = await uploadPrescription(file, videoProof);
            setPrescriptions((current) => [savedPrescription, ...current]);
            setFile(null);
            setVideoProof(null);
            window.alert(savedPrescription.ocr_status === "completed"
                ? "Prescription uploaded. A pharmacist will review it before product recommendations are sent."
                : "Prescription uploaded for manual review. Local OCR could not read this file.");
        } catch (uploadError) {
            setError(getApiErrorMessage(
                uploadError,
                "Unable to upload prescription. Please try again."
            ));
        } finally {
            setIsUploading(false);
        }
    };

    return (
        <div className="upload-page">
            <div className="upload-card">
                <FaFileMedical className="upload-icon" />

                <h2>Upload Prescription</h2>

                <p>
                    Upload your doctor's prescription and a short video proof for the pharmacist to review. PDF/JPEG/PNG up to 10 MB; MP4/WebM video up to 25 MB.
                </p>
                {error && <p role="alert">{error}</p>}

                <label className="upload-box">
                    <FaUpload />
                    <span>Choose Prescription</span>

                    <input
                        type="file"
                        accept=".jpg,.jpeg,.png,.pdf"
                        onChange={handleFileChange}
                    />
                </label>

                <label className="upload-box">
                    <FaUpload />
                    <span>Choose Video Proof (MP4 / WebM, max 15 MB)</span>
                    <input type="file" accept="video/mp4,video/webm" onChange={handleVideoChange} />
                </label>
                {videoProof && <div className="selected-file"><FaCheckCircle className="success-icon" /><div><h4>{videoProof.name}</h4><p>{(videoProof.size / 1024 / 1024).toFixed(2)} MB · Video proof</p></div><button type="button" className="delete-file" onClick={() => setVideoProof(null)} aria-label="Remove video proof"><FaTrash /></button></div>}

                {file && (
                    <div className="selected-file">
                        <FaCheckCircle className="success-icon" />

                        <div>
                            <h4>{file.name}</h4>

                            <p>
                                {(file.size / 1024).toFixed(2)} KB
                            </p>
                        </div>

                        <button
                            type="button"
                            className="delete-file"
                            aria-label="Delete selected file"
                            onClick={removeFile}
                        >
                            <FaTrash />
                        </button>
                    </div>
                )}

                <button
                    type="button"
                    className="submit-btn"
                    onClick={submitPrescription}
                    disabled={isUploading || !file || !videoProof}
                >
                    {isUploading ? "Uploading..." : "Submit Prescription & Video Proof"}
                </button>

                {prescriptions.length > 0 && (
                    <div className="uploaded-prescriptions">
                        <h3>Uploaded prescriptions</h3>
                        {prescriptions.map((prescription) => (
                            <div key={prescription.id}>
                                <p>{prescription.filename}</p>
                                <small>OCR: {prescription.ocr_status || "pending"} · awaiting pharmacist review</small>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
};

export default UploadPrescription;