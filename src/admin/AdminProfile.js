import { useEffect, useState } from "react";
import api, { getApiErrorMessage } from "../services/api";
import "./AdminProfile.css";
import { maskEmail, maskPhone } from "../utils/maskContactDetails";

const emptyProfile = { full_name: "", email: "", phone: "", profile_image: "" };
const emptyPassword = {
  current_password: "",
  new_password: "",
  confirm_password: "",
};
const apiOrigin = (process.env.REACT_APP_API_URL || "http://127.0.0.1:8000")
  .replace(/\/api\/?$/i, "")
  .replace(/\/+$/, "");

const getProfileImageUrl = (image) =>
  image && /^https?:\/\//i.test(image) ? image : image ? `${apiOrigin}${image}` : "";

export default function AdminProfile({ backendStatus, onProfileUpdated }) {
  const [profile, setProfile] = useState(emptyProfile);
  const [password, setPassword] = useState(emptyPassword);
  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoLoadFailed, setPhotoLoadFailed] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [profileBackendStatus, setProfileBackendStatus] = useState("");
  const [showContactDetails, setShowContactDetails] = useState(false);

  useEffect(() => {
    let active = true;
    api.get("/api/users/me")
      .then(({ data }) => {
        if (active) {
          setProfile({
            full_name: data.full_name || "",
            email: data.email || "",
            phone: data.phone || "",
            profile_image: data.profile_image || "",
          });
        }
      })
      .catch((requestError) => {
        if (active) {
          setError(getApiErrorMessage(requestError, "Could not load your administrator profile."));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    api.get("/health")
      .then(({ data }) => {
        if (active) setProfileBackendStatus(data.status || "unknown");
      })
      .catch(() => {
        if (active) setProfileBackendStatus("unavailable");
      });
    return () => { active = false; };
  }, []);

  const saveProfile = async (event) => {
    event.preventDefault();
    setSavingProfile(true);
    setError("");
    setNotice("");
    try {
      const { data } = await api.put("/api/users/me", {
        full_name: profile.full_name,
        email: profile.email,
        phone: profile.phone || null,
        profile_image: profile.profile_image || null,
      });
      setProfile({
        full_name: data.full_name || "",
        email: data.email || "",
        phone: data.phone || "",
        profile_image: data.profile_image || "",
      });
      onProfileUpdated?.({
        name: data.full_name,
        email: data.email,
        profile_image: data.profile_image || "",
      });
      setShowContactDetails(false);
      setNotice("Administrator profile updated.");
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, "Could not update your profile."));
    } finally {
      setSavingProfile(false);
    }
  };

  const uploadProfilePhoto = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Choose a JPEG, PNG, or WebP profile photo.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("Profile photos must be 5 MB or smaller.");
      return;
    }

    setUploadingPhoto(true);
    setError("");
    setNotice("");
    try {
      const formData = new FormData();
      formData.append("file", file);
      const { data } = await api.post("/api/uploads/admin/profile-image", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setProfile((current) => ({ ...current, profile_image: data.profile_image }));
      setPhotoLoadFailed(false);
      onProfileUpdated?.({ profile_image: data.profile_image });
      setNotice("Profile photo updated.");
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, "Could not upload your profile photo."));
    } finally {
      setUploadingPhoto(false);
    }
  };

  const changePassword = async (event) => {
    event.preventDefault();
    setSavingPassword(true);
    setError("");
    setNotice("");
    try {
      const { data } = await api.post("/api/admin/change-password", password);
      setPassword(emptyPassword);
      setNotice(data.message);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, "Could not change your password."));
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="admin-profile">
      {error && <p className="admin-alert admin-alert-error" role="alert">{error}</p>}
      {notice && <p className="admin-toast" role="status">{notice}</p>}
      {loading ? (
        <p role="status">Loading administrator profile...</p>
      ) : (
        <>
          <section className="admin-section-surface">
            <header className="admin-section-header">
              <div>
                <h2>Administrator details</h2>
                <p>Update your account name and contact information.</p>
              </div>
              <span className="admin-profile-role">Administrator</span>
            </header>
            <div className="admin-profile-photo">
              <div className="admin-profile-photo-preview">
                {profile.profile_image && !photoLoadFailed ? (
                  <img
                    src={getProfileImageUrl(profile.profile_image)}
                    alt={`${profile.full_name || "Administrator"} profile`}
                    onError={() => setPhotoLoadFailed(true)}
                  />
                ) : (
                  <span>{(profile.full_name || "A").trim().charAt(0).toUpperCase()}</span>
                )}
              </div>
              <div className="admin-profile-photo-copy">
                <strong>Profile photo</strong>
                <small>JPEG, PNG, or WebP · up to 5 MB</small>
              </div>
              <label className="admin-secondary-btn admin-profile-photo-button">
                {uploadingPhoto ? "Uploading..." : "Change photo"}
                <input
                  accept="image/jpeg,image/png,image/webp"
                  aria-label="Change profile photo"
                  disabled={uploadingPhoto}
                  onChange={uploadProfilePhoto}
                  type="file"
                />
              </label>
            </div>
            <form className="admin-profile-form" onSubmit={saveProfile}>
              <label className="admin-field">
                Full name
                <input
                  autoComplete="name"
                  maxLength={100}
                  minLength={2}
                  onChange={(event) => setProfile((current) => ({ ...current, full_name: event.target.value }))}
                  required
                  value={profile.full_name}
                />
              </label>
              <label className="admin-field">
                Email address
                <input
                  autoComplete="email"
                  onChange={(event) => setProfile((current) => ({ ...current, email: event.target.value }))}
                  required
                  readOnly={!showContactDetails}
                  type={showContactDetails ? "email" : "text"}
                  value={showContactDetails ? profile.email : maskEmail(profile.email)}
                />
              </label>
              <label className="admin-field">
                Phone number
                <input
                  autoComplete="tel"
                  onChange={(event) => setProfile((current) => ({ ...current, phone: event.target.value }))}
                  inputMode="numeric"
                  maxLength={10}
                  pattern="[0-9]{10}"
                  placeholder="10-digit number"
                  readOnly={!showContactDetails}
                  value={showContactDetails ? profile.phone : maskPhone(profile.phone)}
                />
              </label>
              <div className="admin-profile-form-actions">
                <button
                  className="admin-secondary-btn"
                  type="button"
                  onClick={() => setShowContactDetails((visible) => !visible)}
                >
                  {showContactDetails ? "Hide contact details" : "Show/edit contact details"}
                </button>
                <button className="admin-primary-btn" disabled={savingProfile} type="submit">
                  {savingProfile ? "Saving profile..." : "Save profile"}
                </button>
              </div>
            </form>
          </section>

          <section className="admin-section-surface">
            <header className="admin-section-header">
              <div>
                <h2>Change password</h2>
                <p>Confirm your current password before setting a new one.</p>
              </div>
            </header>
            <form className="admin-profile-form admin-profile-password-form" onSubmit={changePassword}>
              <label className="admin-field">
                Current password
                <input
                  autoComplete="current-password"
                  minLength={1}
                  onChange={(event) => setPassword((current) => ({ ...current, current_password: event.target.value }))}
                  required
                  type="password"
                  value={password.current_password}
                />
              </label>
              <label className="admin-field">
                New password
                <input
                  autoComplete="new-password"
                  minLength={8}
                  onChange={(event) => setPassword((current) => ({ ...current, new_password: event.target.value }))}
                  required
                  type="password"
                  value={password.new_password}
                />
                <small>Use at least 8 characters.</small>
              </label>
              <label className="admin-field">
                Confirm new password
                <input
                  autoComplete="new-password"
                  minLength={8}
                  onChange={(event) => setPassword((current) => ({ ...current, confirm_password: event.target.value }))}
                  required
                  type="password"
                  value={password.confirm_password}
                />
              </label>
              <div className="admin-profile-form-actions">
                <button className="admin-primary-btn" disabled={savingPassword} type="submit">
                  {savingPassword ? "Changing password..." : "Change password"}
                </button>
              </div>
            </form>
          </section>

          <section className="admin-profile-security-note">
            <strong>Database security</strong>
            <p>
              Database credentials and password hashes are protected on the
              server and are never displayed in your profile. Database status:
              {" "}<span>{backendStatus || profileBackendStatus || "Checking..."}</span>
            </p>
          </section>
        </>
      )}
    </div>
  );
}
