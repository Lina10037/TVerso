export default function Logo({ grande = false }: { grande?: boolean }) {
  return (
    <span className={`logo ${grande ? 'logo--grande' : ''}`}>
      <span className="logo__tv">TV</span>
      <span className="logo__erso">erso</span>
    </span>
  );
}
