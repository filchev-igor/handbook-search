type LinkButtonProps = {
  label: string;
  onClick: () => void;
};

/** An action on this page that looks like the links of the sources; a real link would lead to another page. */
export const LinkButton = ({ label, onClick }: LinkButtonProps) => {
  return (
    <button type="button" className="cursor-pointer underline" onClick={onClick}>
      {label}
    </button>
  );
};
