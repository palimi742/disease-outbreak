function LegendScale({
  title,
  unitLabel,
  scale,
  metricColor,
  ticks,
  maxSuffix = "",
  reportingNote,
}) {
  const [minimum, maximum] = scale;
  const span = maximum - minimum;
  const labels = ticks ?? [minimum, minimum + span / 2, maximum];
  const colors = ticks
    ? ticks
        .slice(1)
        .flatMap((end, i) =>
          Array.from({ length: 8 }, (_, j) =>
            metricColor(ticks[i] + ((end - ticks[i]) * j) / 8),
          ),
        )
        .concat(metricColor(maximum))
    : [0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => metricColor(minimum + t * span));
  const formatTick = (value) =>
    ticks && value !== maximum && value >= 1000 && value % 1000 === 0
      ? value / 1000 + "k"
      : value.toLocaleString("en-US");

  return (
    <>
      <strong>
        {title} ({unitLabel})
      </strong>
      <div
        className="key-gradient"
        style={{
          background: `linear-gradient(to right,${colors.join(",")})`,
        }}
      />
      <div className={ticks ? "key-ticks key-ticks-nonlinear" : "key-ticks"}>
        {labels.map((value, i) => (
          <span key={value}>
            {formatTick(value)}
            {i === labels.length - 1 && maxSuffix}
          </span>
        ))}
      </div>
      {reportingNote && <p className="key-reporting-note">{reportingNote}</p>}
    </>
  );
}

export default function MapKey({
  secondary,
  tertiary,
  extraLegends = [],
  suppressedColor,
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
      {extraLegends.map((info) => (
        <div className="key-secondary" key={info.title}>
          <LegendScale {...info} />
        </div>
      ))}
      {suppressedColor && (
        <span className="key-unavailable">
          <i style={{ background: suppressedColor }} />
          Suppressed
        </span>
      )}
      <span className="key-unavailable">
        <i /> {unavailableLabel}
      </span>
    </aside>
  );
}
