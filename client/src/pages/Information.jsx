import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Container } from '../components/common/Container/Container';
import { Button } from '../components/common/Button/Button';
import { Toast } from '../components/common/Toast/Toast';

const BACKEND_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

export const Information = () => {
  const { user, session, setProfile } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [imageFiles, setImageFiles] = useState([]);
  const [imagePreviews, setImagePreviews] = useState([]);
  const [savedImages, setSavedImages] = useState([]);
  const hasFetchedRef = useRef(false);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [toast, setToast] = useState(null);

  // Pre-fill email, full_name, and saved images once on load
  useEffect(() => {
    if (hasFetchedRef.current) {
      setLoading(false);
      return;
    }
    let isMounted = true;

    const fetchCurrentDetails = async () => {
      if (!session?.access_token) {
        setLoading(false);
        return;
      }

      try {
        const [meRes, imgRes] = await Promise.all([
          fetch(`${BACKEND_URL}/api/auth/me`, {
            headers: { Authorization: `Bearer ${session.access_token}` },
          }),
          fetch(`${BACKEND_URL}/api/restaurant-images`, {
            headers: { Authorization: `Bearer ${session.access_token}` },
          }),
        ]);

        if (meRes.ok) {
          const data = await meRes.json();
          if (isMounted && data.user) {
            const dbName =
              data.user.full_name ||
              user?.user_metadata?.full_name ||
              user?.user_metadata?.name ||
              '';
            setFullName(dbName);
            setBusinessName(data.user.business_name || '');
            setPhone(data.user.phone || '');
            setAddress(data.user.address || '');
            hasFetchedRef.current = true;
          }
        }

        if (imgRes.ok) {
          const imgData = await imgRes.json();
          if (isMounted && Array.isArray(imgData.images)) {
            setSavedImages(imgData.images);
          }
        }
      } catch (err) {
        console.error('Failed to pre-fill partner profile:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchCurrentDetails();
    return () => {
      isMounted = false;
    };
  }, [session, user]);

  // Clean up object URLs on unmount
  useEffect(() => {
    return () => {
      imagePreviews.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [imagePreviews]);

  const handlePhoneChange = (e) => {
    const numeric = e.target.value.replace(/\D/g, '').slice(0, 10);
    setPhone(numeric);
    setErrorMsg('');
  };

  const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
  const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB

  const handleImageChange = (e) => {
    const selected = Array.from(e.target.files || []);
    e.target.value = '';
    if (selected.length === 0) return;

    const currentTotal = savedImages.length + imageFiles.length;
    const remainingSlots = 4 - currentTotal;
    if (remainingSlots <= 0) {
      setErrorMsg('Maximum 4 images allowed. Remove an image first to add another.');
      return;
    }

    const validNewFiles = [];
    const errors = [];

    for (const file of selected) {
      if (!ALLOWED_TYPES.includes(file.type)) {
        errors.push(`"${file.name}" is not a supported format (use JPEG, JPG, PNG, or WebP).`);
        continue;
      }
      if (file.size > MAX_FILE_SIZE) {
        errors.push(`"${file.name}" exceeds the 5MB size limit.`);
        continue;
      }
      const isDuplicate = imageFiles.some(
        (f) => f.name === file.name && f.size === file.size && f.lastModified === file.lastModified
      );
      if (isDuplicate) {
        errors.push(`"${file.name}" is already selected.`);
        continue;
      }
      if (validNewFiles.length < remainingSlots) {
        validNewFiles.push(file);
      }
    }

    if (validNewFiles.length > 0) {
      const updatedFiles = [...imageFiles, ...validNewFiles];
      imagePreviews.forEach((url) => URL.revokeObjectURL(url));
      setImageFiles(updatedFiles);
      setImagePreviews(updatedFiles.map((file) => URL.createObjectURL(file)));
    }

    setErrorMsg(errors.length > 0 ? errors[0] : '');
  };

  const handleRemoveSavedImage = (indexToRemove) => {
    setSavedImages((prev) => prev.filter((_, i) => i !== indexToRemove));
    setErrorMsg('');
  };

  const handleRemoveNewImage = (indexToRemove) => {
    URL.revokeObjectURL(imagePreviews[indexToRemove]);
    setImageFiles((prev) => prev.filter((_, i) => i !== indexToRemove));
    setImagePreviews((prev) => prev.filter((_, i) => i !== indexToRemove));
    setErrorMsg('');
  };

  const totalImagesCount = savedImages.length + imageFiles.length;
  const hasValidImageCount = totalImagesCount >= 2 && totalImagesCount <= 4;

  const isFormComplete =
    fullName.trim().length > 0 &&
    businessName.trim().length > 0 &&
    /^\d{10}$/.test(phone) &&
    address.trim().length > 0 &&
    hasValidImageCount;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!fullName.trim()) {
      setErrorMsg('Please enter your full name.');
      return;
    }
    if (!businessName.trim()) {
      setErrorMsg('Please enter your restaurant / business name.');
      return;
    }
    if (!/^\d{10}$/.test(phone)) {
      setErrorMsg('Please enter a valid 10-digit mobile number.');
      return;
    }
    if (!address.trim()) {
      setErrorMsg('Please enter your business address.');
      return;
    }
    if (!hasValidImageCount) {
      setErrorMsg('Please have between 2 and 4 images of your food or kitchen.');
      return;
    }

    setSubmitting(true);

    try {
      // 1. Update text fields via PATCH /api/users/me
      const profileRes = await fetch(`${BACKEND_URL}/api/users/me`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session?.access_token}`,
        },
        body: JSON.stringify({
          full_name: fullName.trim(),
          business_name: businessName.trim(),
          phone: phone.trim(),
          address: address.trim(),
        }),
      });

      const profileData = await profileRes.json();
      if (!profileRes.ok) {
        throw new Error(profileData.error || 'Failed to save partner details.');
      }

      // 2. Sync combined saved + new images via POST /api/restaurant-images
      const formData = new FormData();
      formData.append('existingImageUrls', JSON.stringify(savedImages.map((img) => img.image_url)));
      imageFiles.forEach((file) => formData.append('images', file));

      const imgRes = await fetch(`${BACKEND_URL}/api/restaurant-images`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${session?.access_token}`,
        },
        body: formData,
      });

      const imgData = await imgRes.json();
      if (!imgRes.ok) {
        throw new Error(imgData.error || 'Failed to save restaurant images.');
      }

      if (setProfile) setProfile(profileData.user);
      setToast({ message: 'Partner details saved successfully!', type: 'success' });

      setTimeout(() => {
        navigate('/setup', { replace: true });
      }, 1000);
    } catch (err) {
      console.error('Partner onboarding error:', err);
      setErrorMsg(err.message || 'An error occurred while saving. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main style={{ minHeight: '85vh', padding: '60px 0', backgroundColor: '#F8F9FA' }}>
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}

      <Container>
        <div
          style={{
            maxWidth: '580px',
            margin: '0 auto',
            backgroundColor: '#FFFFFF',
            padding: '36px',
            borderRadius: '12px',
            border: '1px solid #E8E8E8',
            boxShadow: '0 4px 16px rgba(0,0,0,0.06)',
          }}
        >
          {/* Header */}
          <div style={{ marginBottom: '28px' }}>
            <span
              style={{
                display: 'inline-block',
                fontSize: '0.78rem',
                fontWeight: '800',
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
                color: '#E23744',
                backgroundColor: '#FDF2F2',
                padding: '4px 10px',
                borderRadius: '4px',
                marginBottom: '8px',
              }}
            >
              Partner Onboarding
            </span>
            <h1 style={{ fontSize: '1.75rem', fontWeight: '850', color: '#1C1C1C', marginBottom: '6px' }}>
              Complete Business Details
            </h1>
            <p style={{ color: '#696969', fontSize: '0.92rem', lineHeight: '1.5' }}>
              Provide your kitchen details and 2–4 showcase images so customers can discover your surplus deals.
            </p>
          </div>

          {errorMsg && (
            <div
              style={{
                padding: '10px 14px',
                backgroundColor: '#FDE8E8',
                color: '#C81E1E',
                border: '1px solid #F8B4B4',
                borderRadius: '6px',
                fontSize: '0.88rem',
                marginBottom: '20px',
              }}
            >
              {errorMsg}
            </div>
          )}

          {loading ? (
            <div style={{ textAlign: 'center', padding: '40px 0', color: '#696969' }}>
              Loading partner details...
            </div>
          ) : (
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              {/* Email (Read-Only) */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '0.82rem', fontWeight: '700', color: '#1C1C1C' }}>
                  Email Address
                </label>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '10px 14px',
                    backgroundColor: '#F4F5F7',
                    border: '1px solid #E8E8E8',
                    borderRadius: '6px',
                    fontSize: '0.92rem',
                    color: '#696969',
                  }}
                >
                  <span>{user?.email || 'N/A'}</span>
                  <span
                    style={{
                      fontSize: '0.72rem',
                      fontWeight: '700',
                      color: '#03543F',
                      backgroundColor: '#DEF7EC',
                      padding: '2px 8px',
                      borderRadius: '4px',
                    }}
                  >
                    Verified
                  </span>
                </div>
              </div>

              {/* Full Name */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '0.82rem', fontWeight: '700', color: '#1C1C1C' }}>
                  Owner / Contact Full Name *
                </label>
                <input
                  type="text"
                  required
                  style={{
                    height: '42px',
                    padding: '0 14px',
                    border: '1px solid #E8E8E8',
                    borderRadius: '6px',
                    fontSize: '0.92rem',
                    fontFamily: 'inherit',
                  }}
                  placeholder="e.g. Deep Joshi"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
              </div>

              {/* Business Name */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '0.82rem', fontWeight: '700', color: '#1C1C1C' }}>
                  Restaurant / Business Name *
                </label>
                <input
                  type="text"
                  required
                  style={{
                    height: '42px',
                    padding: '0 14px',
                    border: '1px solid #E8E8E8',
                    borderRadius: '6px',
                    fontSize: '0.92rem',
                    fontFamily: 'inherit',
                  }}
                  placeholder="e.g. The French Loaf Bakery"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                />
              </div>

              {/* Phone (10 digits) */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '0.82rem', fontWeight: '700', color: '#1C1C1C' }}>
                  Business Phone Number *
                </label>
                <div style={{ display: 'flex' }}>
                  <span
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      padding: '0 12px',
                      backgroundColor: '#F4F5F7',
                      border: '1px solid #E8E8E8',
                      borderRight: 'none',
                      borderTopLeftRadius: '6px',
                      borderBottomLeftRadius: '6px',
                      fontSize: '0.9rem',
                      color: '#1C1C1C',
                      fontWeight: '600',
                    }}
                  >
                    +91
                  </span>
                  <input
                    type="tel"
                    required
                    style={{
                      flex: 1,
                      height: '42px',
                      padding: '0 14px',
                      border: '1px solid #E8E8E8',
                      borderTopRightRadius: '6px',
                      borderBottomRightRadius: '6px',
                      fontSize: '0.92rem',
                      fontFamily: 'inherit',
                    }}
                    placeholder="10-digit mobile number"
                    value={phone}
                    onChange={handlePhoneChange}
                  />
                </div>
              </div>

              {/* Business Address */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '0.82rem', fontWeight: '700', color: '#1C1C1C' }}>
                  Store / Pickup Address *
                </label>
                <textarea
                  rows={3}
                  required
                  style={{
                    padding: '10px 14px',
                    border: '1px solid #E8E8E8',
                    borderRadius: '6px',
                    fontSize: '0.92rem',
                    fontFamily: 'inherit',
                    resize: 'vertical',
                  }}
                  placeholder="Shop number, street name, landmark, area, and pincode"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                />
              </div>

              {/* Showcase Images (2-4) */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <label style={{ fontSize: '0.82rem', fontWeight: '700', color: '#1C1C1C' }}>
                  Storefront / Food Images (2 to 4 images required) *
                </label>

                <input
                  type="file"
                  accept="image/jpeg,image/jpg,image/png,image/webp"
                  multiple
                  onChange={handleImageChange}
                  disabled={totalImagesCount >= 4}
                  style={{ fontSize: '0.88rem' }}
                />

                {totalImagesCount > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', marginTop: '8px' }}>
                    {savedImages.map((img, idx) => (
                      <div
                        key={`saved-${img.id || idx}`}
                        style={{
                          position: 'relative',
                          width: '88px',
                          height: '88px',
                          borderRadius: '8px',
                          overflow: 'hidden',
                          border: '1px solid #E8E8E8',
                        }}
                      >
                        <img
                          src={`${BACKEND_URL}${img.image_url}`}
                          alt={`Saved ${idx + 1}`}
                          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveSavedImage(idx)}
                          aria-label="Remove saved image"
                          style={{
                            position: 'absolute',
                            top: '4px',
                            right: '4px',
                            width: '22px',
                            height: '22px',
                            borderRadius: '50%',
                            backgroundColor: 'rgba(0,0,0,0.65)',
                            color: '#FFFFFF',
                            fontSize: '14px',
                            lineHeight: '1',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          &times;
                        </button>
                      </div>
                    ))}

                    {imagePreviews.map((src, idx) => (
                      <div
                        key={`new-${idx}`}
                        style={{
                          position: 'relative',
                          width: '88px',
                          height: '88px',
                          borderRadius: '8px',
                          overflow: 'hidden',
                          border: '1px solid #E8E8E8',
                        }}
                      >
                        <img
                          src={src}
                          alt={`Preview ${idx + 1}`}
                          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveNewImage(idx)}
                          aria-label="Remove new image"
                          style={{
                            position: 'absolute',
                            top: '4px',
                            right: '4px',
                            width: '22px',
                            height: '22px',
                            borderRadius: '50%',
                            backgroundColor: 'rgba(0,0,0,0.65)',
                            color: '#FFFFFF',
                            fontSize: '14px',
                            lineHeight: '1',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          &times;
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <p style={{ fontSize: '0.78rem', color: !hasValidImageCount ? '#E23744' : '#696969' }}>
                  {totalImagesCount} of 4 selected (minimum 2 required). Supported: JPEG, JPG, PNG, WebP (max 5MB).
                </p>
              </div>

              {/* Submit Button */}
              <div style={{ paddingTop: '8px' }}>
                <Button
                  variant="primary"
                  size="lg"
                  fullWidth
                  type="submit"
                  disabled={submitting || !isFormComplete}
                >
                  {submitting ? 'Saving & Uploading...' : 'Save & Continue'}
                </Button>
              </div>
            </form>
          )}
        </div>
      </Container>
    </main>
  );
};
