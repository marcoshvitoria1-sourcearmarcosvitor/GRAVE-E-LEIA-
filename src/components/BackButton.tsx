interface Props {
  onClick: () => void;
}

// Botão único de retorno à tela inicial, presente em toda função.
export default function BackButton({ onClick }: Props) {
  return (
    <button className="back-button" onClick={onClick} aria-label="Voltar para a tela inicial">
      ←
    </button>
  );
}
