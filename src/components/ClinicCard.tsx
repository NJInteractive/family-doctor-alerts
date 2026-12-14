import { badgeText, statusLabel, type ClinicWithDistance } from '@/lib/clinics';
import RequestForm from './RequestForm';

/** One clinic card. Status only — no numeric spots count is shown anywhere. */
export default function ClinicCard({ clinic }: { clinic: ClinicWithDistance }) {
  const badgeClass =
    clinic.tier === 'verified' && clinic.status === 'accepting'
      ? 'badge-accepting'
      : clinic.status === 'waitlist'
        ? 'badge-waitlist'
        : 'badge-paused';

  return (
    <article className="clinic-card">
      <div className="clinic-card-top">
        <h3>{clinic.name}</h3>
        <span className={`badge ${badgeClass}`}>{badgeText(clinic)}</span>
      </div>
      <p className="clinic-meta">
        {clinic.area} · {clinic.addressLine}
        {clinic.distanceKm !== null &&
          (clinic.distanceKm < 1
            ? ' · under 1 km away'
            : ` · ~${clinic.distanceKm.toFixed(1)} km away`)}
      </p>
      <p className={`status-line status-${clinic.status}`}>
        {statusLabel(clinic)}
      </p>
      <p className="clinic-note">{clinic.note}</p>
      <div className="clinic-tags" aria-label="Languages spoken">
        {clinic.languages.map((lang) => (
          <span key={lang} className="tag">
            {lang}
          </span>
        ))}
        {clinic.isSample && <span className="tag">Sample listing</span>}
      </div>
      <RequestForm clinic={clinic} />
    </article>
  );
}
