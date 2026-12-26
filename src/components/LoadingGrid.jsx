export default function LoadingGrid({ count = 3 }) {
  return (
    <div className="skeleton-grid" aria-busy="true" aria-label="Loading listings">
      {Array.from({ length: count }).map((_, index) => (
        <div className="skeleton-card" key={index}>
          <div className="skeleton-media" />
          <div className="skeleton-body">
            <div className="skeleton-line short" />
            <div className="skeleton-line tall" />
            <div className="skeleton-line medium" />
          </div>
        </div>
      ))}
    </div>
  );
}
