/** An action on this page that looks like the links of the sources; a real link would lead to another page. */
export const LinkButton = ({ label, onClick }: { label: string; onClick: () => void }) => {
  return (
    <button type="button" className="cursor-pointer underline" onClick={onClick}>
      {label}
    </button>
  );
};
