import { Fragment, type CSSProperties } from "react";
import { Icon } from "@/components/icon";
import { HeroBackdrop } from "@/components/home/hero-backdrop";
import { HeroCycle } from "@/components/home/hero-cycle";
import { hero, services, type HeroTone, type HeroToken } from "@/content/home";

type HeroItem =
  | { kind: "word"; text: string; tone?: HeroTone }
  | {
      kind: "cycle";
      words: readonly string[];
      tone?: HeroTone;
      cursor: string;
    };

/** Flattens a row into single words so each word can animate on its own. */
function toItems(row: HeroToken[]): HeroItem[] {
  return row.flatMap((token): HeroItem[] => {
    if ("cycle" in token) {
      const { cycle, tone, cursor } = token;
      return [{ kind: "cycle", words: cycle, tone, cursor }];
    }
    return token.text
      .split(" ")
      .map((text): HeroItem => ({ kind: "word", text, tone: token.tone }));
  });
}

/** Stagger index for the CSS entrance in globals.css. */
function stagger(name: "--i" | "--w" | "--d", index: number) {
  return { [name]: index } as CSSProperties;
}

/** `firstWord` is the headline-wide index of this row's first word. */
function HeroRow({ items, firstWord }: { items: HeroItem[]; firstWord: number }) {
  let word = firstWord;
  return items.map((item, index) => {
    const hasNext = index < items.length - 1;
    if (item.kind === "word") {
      // The separating space lives inside the word, so the accessible name keeps it.
      return (
        <span
          className="hero-word"
          data-tone={item.tone}
          data-hero-word
          style={stagger("--w", word++)}
          key={index}
        >
          {hasNext ? `${item.text} ` : item.text}
        </span>
      );
    }
    return (
      <Fragment key={index}>
        <HeroCycle
          words={item.words}
          tone={item.tone}
          cursor={item.cursor}
          index={word++}
        />
        {hasNext ? " " : null}
      </Fragment>
    );
  });
}

export function Hero() {
  const rows = hero.title.map(toItems);
  // Words ink in one after another across the whole headline.
  const firstWords = rows.map(
    (_, index) => rows.slice(0, index).flat().length,
  );
  return (
    <section className="hero" aria-labelledby="hero-title">
      <HeroBackdrop />
      <div className="hero-stage wrap">
        <h1 id="hero-title" className="hero-title">
          {rows.map((items, index) => (
            <Fragment key={index}>
              <span
                className="hero-row"
                data-hero-line
                style={stagger("--i", index)}
              >
                <HeroRow items={items} firstWord={firstWords[index]} />
              </span>
              {index < rows.length - 1 ? " " : null}
            </Fragment>
          ))}
        </h1>
        <p className="hero-lede" data-hero-detail style={stagger("--d", 0)}>
          {hero.description}
        </p>
        <div
          className="hero-actions"
          data-hero-detail
          style={stagger("--d", 1)}
        >
          <a className="button button-arrow" href="#contact">
            Tell us your problem{" "}
            <span>
              <Icon name="arrow" />
            </span>
          </a>
          <a className="quiet-link" href="#work">
            Explore our work <Icon name="up-right" />
          </a>
        </div>
      </div>
      <ul className="hero-services wrap" aria-label="What we build">
        {services.map(({ id, title, action }, index) => (
          <li key={id} data-hero-detail style={stagger("--d", index + 2)}>
            <a href="#contact" data-inquiry-topic={id} aria-label={action}>
              <span className="hero-service-num" aria-hidden="true">
                {String(index + 1).padStart(2, "0")}
              </span>
              <span className="hero-service-title">{title}</span>
              <Icon name="up-right" />
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
