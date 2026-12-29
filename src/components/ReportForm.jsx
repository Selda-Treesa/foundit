import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Upload, X } from 'lucide-react';
import Field from './Field';
import MatchList from './MatchList';
import { CATEGORIES, DESCRIPTION_MAX, ITEM_TYPES, LOCATION_MAX, TITLE_MAX } from '../utils/constants';
import { getMaxSelectableDate, getTodayDateInput, validateImageFile, validateItemForm } from '../utils/validation';
import { formatFileSize } from '../utils/formatting';
import { toUserFriendlyError } from '../utils/errors';
import { saveManageCode } from '../utils/manageCodes';
import { createListing } from '../services/itemsService';
import { uploadItemImage } from '../services/storageService';
import { isSupabaseConfigured } from '../services/supabase';

const emptyValues = () => ({
  title: '', category: '', location: '', itemDate: getTodayDateInput(), description: '',
  contactName: '', whatsapp: '+91 ', whatsappConsent: false, email: '', emailConsent: false,
});

export default function ReportForm({ type, onTypeChange }) {
  const [values, setValues] = useState(emptyValues);
  const [imageFile, setImageFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState(null);
  const fileInput = useRef(null);
  const lock = useRef(false);
  const uploaded = useRef(null); // reuse the upload if saving the listing has to be retried
  const found = type === ITEM_TYPES.FOUND;

  useEffect(() => {
    if (!imageFile) {
      setPreviewUrl('');
      return undefined;
    }
    const url = URL.createObjectURL(imageFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [imageFile]);

  function set(name, value) {
    setValues((v) => ({ ...v, [name]: value }));
    setErrors((e) => ({ ...e, [name]: undefined, contactMethod: undefined }));
  }
  const bind = (name) => ({
    name,
    value: values[name],
    disabled: busy,
    onChange: (e) => set(name, e.target.value),
  });

  function removeImage() {
    setImageFile(null);
    setErrors((e) => ({ ...e, imageFile: undefined }));
    if (fileInput.current) fileInput.current.value = '';
  }

  function handleFile(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const problem = validateImageFile(file);
    if (problem) removeImage();
    else setImageFile(file);
    setErrors((e) => ({ ...e, imageFile: problem || undefined }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (lock.current) return;
    const form = event.currentTarget;
    setSubmitError('');
    const problems = validateItemForm({ ...values, type, imageFile });
    setErrors(problems);
    if (Object.keys(problems).length) {
      requestAnimationFrame(() => (form.querySelector('[aria-invalid="true"]') || form.querySelector('.form-error'))?.focus());
      return;
    }

    lock.current = true;
    setBusy(true);
    try {
      let imageUrl = null;
      if (imageFile) {
        if (uploaded.current?.file !== imageFile) {
          setStatus('Uploading photograph…');
          uploaded.current = { file: imageFile, url: await uploadItemImage(imageFile) };
        }
        imageUrl = uploaded.current.url;
      }
      setStatus('Saving listing…');
      const result = await createListing({ ...values, type, imageUrl });
      saveManageCode(result.id, result.manage_code);
      setCreated({
        id: result.id, code: result.manage_code, type, status: 'open',
        title: values.title.trim(), category: values.category, location: values.location.trim(),
        description: values.description.trim(), item_date: values.itemDate,
      });
      setValues(emptyValues());
      removeImage();
      window.scrollTo(0, 0);
    } catch (err) {
      setSubmitError(toUserFriendlyError(err));
    } finally {
      lock.current = false;
      setBusy(false);
      setStatus('');
    }
  }

  if (created) {
    return (
      <div className="report-success">
        <div className="banner banner-success" role="status">
          <p><strong>Your {created.type} item is posted.</strong> “{created.title}” is now on the board.</p>
          <p>
            Save this management code. You need it to remove the listing or mark it returned, and it is not shown again.
            It is also remembered in this browser.
          </p>
          <p><code className="manage-code">{created.code}</code></p>
          <div className="banner-actions">
            <Link to={`/items/${created.id}`} className="btn btn-primary btn-sm">View listing</Link>
            <Link to="/browse" className="btn btn-outline btn-sm">Browse listings</Link>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setCreated(null)}>
              Post another item
            </button>
          </div>
        </div>
        {created.type === 'lost' ? <MatchList lostItem={created} /> : null}
      </div>
    );
  }

  return (
    <form className="report-form-card form-grid" onSubmit={handleSubmit} noValidate>
      {submitError ? <div className="banner banner-error" role="alert">{submitError}</div> : null}

      <fieldset className="fieldset">
        <legend className="form-label">What are you posting?</legend>
        <div className="type-toggle-row">
          {[['lost', 'Lost item', 'Something you misplaced'], ['found', 'Found item', 'Something you picked up']].map(
            ([value, label, hint]) => (
              <label key={value} className={`type-option${type === value ? ' is-selected' : ''}`}>
                <input type="radio" name="type" className="sr-only" checked={type === value} disabled={busy}
                  onChange={() => { onTypeChange(value); setErrors({}); }} />
                <span className="type-option-title">{label}</span>
                <span className="type-option-desc">{hint}</span>
              </label>
            )
          )}
        </div>
      </fieldset>

      <Field id="title" label="Item name" required error={errors.title}>
        {(a) => <input {...a} {...bind('title')} className="text-input" maxLength={TITLE_MAX}
          placeholder={found ? 'e.g. Silver glasses in a brown case' : 'e.g. Black leather wallet'} />}
      </Field>

      <div className="form-row-2">
        <Field id="category" label="Category" required error={errors.category}>
          {(a) => (
            <select {...a} {...bind('category')} className="select-input">
              <option value="">Select a category</option>
              {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          )}
        </Field>
        <Field id="itemDate" label={found ? 'Date found' : 'Date lost'} required error={errors.itemDate}>
          {(a) => <input {...a} {...bind('itemDate')} type="date" className="text-input" max={getMaxSelectableDate()} />}
        </Field>
      </div>

      <Field id="location" label={found ? 'Where you found it' : 'Where you lost it'} required error={errors.location}>
        {(a) => <input {...a} {...bind('location')} className="text-input" maxLength={LOCATION_MAX}
          placeholder="e.g. Main Library, 2nd floor" />}
      </Field>

      <Field id="description" label={found ? 'Describe what you found' : 'Describe what you lost'} required error={errors.description}
        hint="This is public. Leave out phone numbers, email addresses and ID numbers.">
        {(a) => <textarea {...a} {...bind('description')} className="textarea-input" maxLength={DESCRIPTION_MAX}
          placeholder="Colour, brand, stickers or other details" />}
      </Field>

      <div className="form-field">
        <label className="form-label" htmlFor="photo">Photograph (optional)</label>
        <div className="upload-box">
          <input ref={fileInput} id="photo" type="file" className="sr-only" disabled={busy} onChange={handleFile}
            accept="image/jpeg,image/png,image/webp" />
          {previewUrl && imageFile ? (
            <div className="upload-preview">
              <div className="upload-preview-frame">
                <img src={previewUrl} alt="Selected item preview" className="upload-preview-img" />
              </div>
              <div className="upload-preview-meta">
                <span>{imageFile.name}, {formatFileSize(imageFile.size)}</span>
                <button type="button" className="btn btn-outline btn-sm" disabled={busy}
                  onClick={() => fileInput.current?.click()}>Replace photo</button>
                <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={removeImage}>
                  <X size={15} aria-hidden="true" /> Remove photo
                </button>
              </div>
            </div>
          ) : (
            <button type="button" className="upload-trigger" disabled={busy} onClick={() => fileInput.current?.click()}>
              <Upload size={22} strokeWidth={1.6} aria-hidden="true" />
              <span>Choose a JPG, PNG or WEBP photograph</span>
              <span className="form-hint">Maximum 5 MB</span>
            </button>
          )}
        </div>
        {errors.imageFile ? <p className="form-error" role="alert">{errors.imageFile}</p> : null}
      </div>

      <fieldset className="fieldset form-grid">
        <legend className="panel-title">How people can reach you</legend>
        <Field id="contactName" label="Contact name" required error={errors.contactName}
          hint="Kept private. It is not shown on the listing.">
          {(a) => <input {...a} {...bind('contactName')} className="text-input" maxLength={80} autoComplete="name" />}
        </Field>
        <Field id="whatsapp" label="WhatsApp number with country code" error={errors.whatsapp}
          hint="Saved only if you tick the box below.">
          {(a) => <input {...a} {...bind('whatsapp')} type="tel" className="text-input" maxLength={24} autoComplete="tel" />}
        </Field>
        <label className="check-row">
          <input type="checkbox" checked={values.whatsappConsent} disabled={busy}
            onChange={(e) => set('whatsappConsent', e.target.checked)} />
          <span>
            I agree to be contacted on WhatsApp about this listing. Anyone who uses the contact button will get my number.
          </span>
        </label>
        <Field id="email" label="Email (optional)" error={errors.email}>
          {(a) => <input {...a} {...bind('email')} type="email" className="text-input" maxLength={254} autoComplete="email" />}
        </Field>
        <p className="form-hint">Campus administrators can see the contact details you submit, even if you do not share them publicly.</p>
        <label className="check-row">
          <input type="checkbox" checked={values.emailConsent} disabled={busy}
            onChange={(e) => set('emailConsent', e.target.checked)} />
          <span>Let people who want to contact me about this listing see my email.</span>
        </label>
        {errors.contactMethod ? <p className="form-error" role="alert" tabIndex={-1}>{errors.contactMethod}</p> : null}
      </fieldset>

      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={busy || !isSupabaseConfigured}>
          {busy ? status || 'Posting…' : found ? 'Post found item' : 'Post lost item'}
        </button>
        <Link to="/browse" className="btn btn-outline">Cancel</Link>
      </div>
    </form>
  );
}
