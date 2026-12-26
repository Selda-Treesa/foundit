import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Upload, X } from 'lucide-react';
import {
  CATEGORIES,
  DESCRIPTION_MAX,
  ITEM_TYPES,
  LOCATION_MAX,
  TITLE_MAX,
} from '../utils/constants';
import {
  getMaxSelectableDate,
  getTodayDateInput,
  validateImageFile,
  validateItemForm,
} from '../utils/validation';
import { formatFileSize } from '../utils/formatting';
import { toUserFriendlyError } from '../utils/errors';
import { createItem } from '../services/itemsService';
import { uploadItemImage } from '../services/storageService';
import { isSupabaseConfigured } from '../services/supabase';

export default function ReportForm({ initialType = ITEM_TYPES.LOST }) {
  const normalizedInitial =
    initialType === ITEM_TYPES.FOUND ? ITEM_TYPES.FOUND : ITEM_TYPES.LOST;

  const [type, setType] = useState(normalizedInitial);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('');
  const [location, setLocation] = useState('');
  const [itemDate, setItemDate] = useState(getTodayDateInput());
  const [description, setDescription] = useState('');
  const [imageFile, setImageFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');

  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createdItem, setCreatedItem] = useState(null);

  const fileInputRef = useRef(null);
  const submittingRef = useRef(false);

  useEffect(() => {
    setType(normalizedInitial);
    setCreatedItem(null);
    setSubmitError('');
  }, [normalizedInitial]);

  useEffect(() => {
    if (!imageFile) {
      setPreviewUrl('');
      return undefined;
    }
    const url = URL.createObjectURL(imageFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [imageFile]);

  function clearFieldError(name) {
    setFieldErrors((prev) => {
      if (!prev[name]) return prev;
      const next = { ...prev };
      delete next[name];
      return next;
    });
  }

  function handleFileChange(event) {
    const file = event.target.files?.[0] || null;
    if (!file) return;

    const validationError = validateImageFile(file);
    if (validationError) {
      setImageFile(null);
      setFieldErrors((prev) => ({ ...prev, imageFile: validationError }));
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    setImageFile(file);
    clearFieldError('imageFile');
  }

  function handleRemoveFile() {
    setImageFile(null);
    clearFieldError('imageFile');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }

  function handleResetForm() {
    setTitle('');
    setCategory('');
    setLocation('');
    setItemDate(getTodayDateInput());
    setDescription('');
    handleRemoveFile();
    setFieldErrors({});
    setSubmitError('');
    setStatusMessage('');
    setCreatedItem(null);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (submittingRef.current) return;

    setSubmitError('');
    setStatusMessage('');
    setCreatedItem(null);

    const errors = validateItemForm({
      type,
      title,
      category,
      location,
      description,
      itemDate,
      imageFile,
    });

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    submittingRef.current = true;
    setIsSubmitting(true);

    try {
      let uploadedImageUrl = null;

      if (imageFile) {
        setStatusMessage('Uploading photograph…');
        uploadedImageUrl = await uploadItemImage(imageFile);
      }

      setStatusMessage('Saving listing to noticeboard…');
      const saved = await createItem({
        type,
        title,
        category,
        location,
        description,
        itemDate,
        imageUrl: uploadedImageUrl,
      });

      setCreatedItem(saved);
      setTitle('');
      setCategory('');
      setLocation('');
      setItemDate(getTodayDateInput());
      setDescription('');
      handleRemoveFile();
      setStatusMessage('');
    } catch (error) {
      setSubmitError(toUserFriendlyError(error));
      setStatusMessage('');
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  if (createdItem) {
    return (
      <div className="report-form-card">
        <div className="banner banner-success" role="status" aria-live="polite">
          <div className="banner-content">
            <p>
              <strong>Your {createdItem.type} report is live on the noticeboard.</strong>
            </p>
            <p>
              &ldquo;{createdItem.title}&rdquo; has been saved under {createdItem.category} at{' '}
              {createdItem.location}.
            </p>
            <div className="banner-actions">
              <Link to={`/items/${createdItem.id}`} className="btn btn-primary btn-sm">
                View Listing
              </Link>
              <Link to="/browse" className="btn btn-outline btn-sm">
                Browse All Listings
              </Link>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleResetForm}
              >
                Submit Another Report
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form className="report-form-card" onSubmit={handleSubmit} noValidate>
      <div className="form-grid">
        {submitError ? (
          <div className="banner banner-error" role="alert">
            <p>{submitError}</p>
          </div>
        ) : null}

        <div className="form-field">
          <span className="form-label">
            Report type<span className="form-required">*</span>
          </span>
          <div className="type-toggle-row" role="radiogroup" aria-label="Report type">
            <button
              type="button"
              role="radio"
              aria-checked={type === ITEM_TYPES.LOST}
              className={`type-option${type === ITEM_TYPES.LOST ? ' is-selected' : ''}`}
              disabled={isSubmitting}
              onClick={() => {
                setType(ITEM_TYPES.LOST);
                clearFieldError('type');
              }}
            >
              <span className="type-option-title">Lost item</span>
              <span className="type-option-desc">Something you misplaced on campus</span>
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={type === ITEM_TYPES.FOUND}
              className={`type-option${type === ITEM_TYPES.FOUND ? ' is-selected' : ''}`}
              disabled={isSubmitting}
              onClick={() => {
                setType(ITEM_TYPES.FOUND);
                clearFieldError('type');
              }}
            >
              <span className="type-option-title">Found item</span>
              <span className="type-option-desc">Something you picked up or spotted</span>
            </button>
          </div>
          {fieldErrors.type ? <p className="form-error">{fieldErrors.type}</p> : null}
        </div>

        <div className="form-field">
          <label className="form-label" htmlFor="item-title">
            Item name<span className="form-required">*</span>
          </label>
          <input
            id="item-title"
            name="title"
            type="text"
            className="text-input"
            maxLength={TITLE_MAX}
            placeholder={
              type === ITEM_TYPES.FOUND
                ? 'e.g. Silver reading glasses in brown case'
                : 'e.g. Dark green insulated water bottle'
            }
            value={title}
            disabled={isSubmitting}
            aria-invalid={Boolean(fieldErrors.title)}
            aria-describedby={fieldErrors.title ? 'item-title-error' : undefined}
            onChange={(e) => {
              setTitle(e.target.value);
              clearFieldError('title');
            }}
          />
          {fieldErrors.title ? (
            <p id="item-title-error" className="form-error">
              {fieldErrors.title}
            </p>
          ) : null}
        </div>

        <div className="form-row-2">
          <div className="form-field">
            <label className="form-label" htmlFor="item-category">
              Category<span className="form-required">*</span>
            </label>
            <select
              id="item-category"
              name="category"
              className="select-input"
              value={category}
              disabled={isSubmitting}
              aria-invalid={Boolean(fieldErrors.category)}
              aria-describedby={fieldErrors.category ? 'item-category-error' : undefined}
              onChange={(e) => {
                setCategory(e.target.value);
                clearFieldError('category');
              }}
            >
              <option value="">Select a category</option>
              {CATEGORIES.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
            {fieldErrors.category ? (
              <p id="item-category-error" className="form-error">
                {fieldErrors.category}
              </p>
            ) : null}
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="item-date">
              Date {type === ITEM_TYPES.FOUND ? 'found' : 'lost'}
            </label>
            <input
              id="item-date"
              name="itemDate"
              type="date"
              className="text-input tabular-nums"
              max={getMaxSelectableDate()}
              value={itemDate}
              disabled={isSubmitting}
              aria-invalid={Boolean(fieldErrors.itemDate)}
              aria-describedby={fieldErrors.itemDate ? 'item-date-error' : undefined}
              onChange={(e) => {
                setItemDate(e.target.value);
                clearFieldError('itemDate');
              }}
            />
            {fieldErrors.itemDate ? (
              <p id="item-date-error" className="form-error">
                {fieldErrors.itemDate}
              </p>
            ) : null}
          </div>
        </div>

        <div className="form-field">
          <label className="form-label" htmlFor="item-location">
            Location<span className="form-required">*</span>
          </label>
          <input
            id="item-location"
            name="location"
            type="text"
            className="text-input"
            maxLength={LOCATION_MAX}
            placeholder="e.g. Main Library, 2nd floor reading room"
            value={location}
            disabled={isSubmitting}
            aria-invalid={Boolean(fieldErrors.location)}
            aria-describedby={fieldErrors.location ? 'item-location-error' : undefined}
            onChange={(e) => {
              setLocation(e.target.value);
              clearFieldError('location');
            }}
          />
          {fieldErrors.location ? (
            <p id="item-location-error" className="form-error">
              {fieldErrors.location}
            </p>
          ) : null}
        </div>

        <div className="form-field">
          <label className="form-label" htmlFor="item-description">
            Description
          </label>
          <textarea
            id="item-description"
            name="description"
            className="textarea-input"
            maxLength={DESCRIPTION_MAX}
            placeholder="Share helpful details like color, stickers, brand, or where exactly you saw it."
            value={description}
            disabled={isSubmitting}
            aria-invalid={Boolean(fieldErrors.description)}
            aria-describedby="item-description-hint"
            onChange={(e) => {
              setDescription(e.target.value);
              clearFieldError('description');
            }}
          />
          <p id="item-description-hint" className="form-hint">
            Descriptions are public. Do not include phone numbers, email addresses, or ID
            numbers.
          </p>
          <p className="form-counter tabular-nums">
            {description.length} / {DESCRIPTION_MAX}
          </p>
          {fieldErrors.description ? (
            <p className="form-error">{fieldErrors.description}</p>
          ) : null}
        </div>

        <div className="form-field">
          <label className="form-label" htmlFor="item-photo">
            Item photograph <span className="form-hint">(optional)</span>
          </label>
          <div className="upload-box">
            <input
              ref={fileInputRef}
              id="item-photo"
              type="file"
              accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
              className="sr-only"
              disabled={isSubmitting}
              onChange={handleFileChange}
            />

            {previewUrl && imageFile ? (
              <div className="upload-preview">
                <div className="upload-preview-frame">
                  <img
                    src={previewUrl}
                    alt="Selected item preview"
                    className="upload-preview-img"
                  />
                </div>
                <div className="upload-preview-meta">
                  <span>
                    {imageFile.name} · {formatFileSize(imageFile.size)}
                  </span>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    disabled={isSubmitting}
                    onClick={handleRemoveFile}
                  >
                    <X size={15} aria-hidden="true" />
                    Remove photo
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                className="upload-trigger"
                disabled={isSubmitting}
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload size={22} strokeWidth={1.6} aria-hidden="true" />
                <span>Choose a JPG, PNG, or WEBP photograph</span>
                <span className="form-hint">Maximum file size: 5 MB</span>
              </button>
            )}
          </div>
          {fieldErrors.imageFile ? (
            <p className="form-error">{fieldErrors.imageFile}</p>
          ) : null}
        </div>

        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
            {isSubmitting
              ? statusMessage || 'Submitting…'
              : type === ITEM_TYPES.FOUND
                ? 'Submit Found Report'
                : 'Submit Lost Report'}
          </button>
          <Link to="/browse" className="btn btn-outline">
            Cancel
          </Link>
          {!isSupabaseConfigured ? (
            <span className="form-hint">
              Connect Supabase in .env to save reports.
            </span>
          ) : null}
        </div>
      </div>
    </form>
  );
}
