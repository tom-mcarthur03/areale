type FlagProps = {
  code: string;
  name: string;
  className?: string;
};

export function Flag({ code, name, className = "" }: FlagProps) {
  return (
    <span
      className={`fi fi-${code.toLowerCase()} flag ${className}`}
      role="img"
      aria-label={`${name} flag`}
    />
  );
}
