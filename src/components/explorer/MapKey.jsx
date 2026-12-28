function LegendScale({
  title,
  unitLabel,
  scale,
  metricColor,
  maxSuffix = "",
  reportingNote,
}) {
  const [minimum, maximum] = scale;
  const span = maximum - minimum;
  const formatTick = (value) => value.toLocaleString("en-US");

  return (
    <>
      <strong>
        {title} ({unitLabel})
      </strong>
      <div
        className="key-gradient"
        style={{
          background: `linear-gradient(to right,${[0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => metricColor(minimum + t * span)).join(",")})`,
        }}
      />
      <div className="key-ticks">
        <span>{formatTick(minimum)}</span>
        <span>{formatTick(minimum + span / 2)}</span>
        <span>
          {formatTick(maximum)}
          {maxSuffix}
        </span>
      </div>
      {reportingNote && <p className="key-reporting-note">{reportingNote}</p>}
    </>
  );
}

export default function MapKey({
  secondary,
  tertiary,
  unavailableLabel = "No data",
  ...primary
}) {
  return (
    <aside className="map-key" aria-label="Map key">
      <LegendScale {...primary} />
      {secondary && (
        <div className="key-secondary">
          <LegendScale {...secondary} />
        </div>
      )}
      {tertiary && (
        <div className="key-secondary">
          <LegendScale {...tertiary} />
        </div>
      )}
      <span className="key-unavailable">
        <i /> {unavailableLabel}
      </span>
    </aside>
  );
}
