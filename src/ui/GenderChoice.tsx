import { GENDER, GENDER_IDS, type Gender } from "../content/gender";
import { Ways } from "./settings/Looks";

interface Props {
  gender: Gender | null;
  onPick: (gender: Gender) => void;
}

export function GenderChoice({ gender, onPick }: Props) {
  return (
    <Ways
      name="gender"
      legend={GENDER.label}
      ways={GENDER_IDS}
      at={gender}
      says={(id) => GENDER.names[id]}
      onPick={onPick}
    />
  );
}
