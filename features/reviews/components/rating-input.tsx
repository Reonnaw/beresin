import { StarIcon } from "@/features/reviews/components/rating-stars";
import { MAX_RATING } from "@/features/reviews/lib/rating";

type RatingInputProps = {
  legend: string;
  /** Chosen stars, 0 while nothing is chosen. */
  value: number;
  onChange: (value: number) => void;
};

/** Star radio group, submitted as "rating". */
export function RatingInput({ legend, value, onChange }: RatingInputProps) {
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 text-sm font-semibold">{legend}</legend>
      <div className="flex gap-1">
        {Array.from({ length: MAX_RATING }, (_, index) => {
          const stars = index + 1;
          return (
            <label
              key={stars}
              className="cursor-pointer rounded-sm p-0.5 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent"
            >
              <input
                type="radio"
                name="rating"
                value={stars}
                checked={value === stars}
                onChange={() => onChange(stars)}
                required
                className="sr-only"
              />
              <StarIcon filled={stars <= value} className="size-7" />
              <span className="sr-only">{stars} bintang</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
