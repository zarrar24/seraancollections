"use client";

import Image from "next/image";
import UiIcon from "./UiIcon";
import { useMemo, useState } from "react";
import { money, products, type Category, type Daypart, type Occasion, type Product } from "@/lib/catalog";

type GenderChoice = "Any" | Category;
type StyleChoice = "Fresh" | "Sweet" | "Woody" | "Floral" | "Bold" | "Clean";

type Answers = {
  gender?: GenderChoice;
  style?: StyleChoice;
  daypart?: Daypart;
  occasion?: Occasion;
};

const questions = [
  { key: "gender" as const, eyebrow: "01 · WHO IS IT FOR?", title: "Choose your world", options: ["Men", "Women", "Unisex", "Any"] as GenderChoice[] },
  { key: "style" as const, eyebrow: "02 · THE MOOD", title: "What should it feel like?", options: ["Fresh", "Sweet", "Woody", "Floral", "Bold", "Clean"] as StyleChoice[] },
  { key: "daypart" as const, eyebrow: "03 · THE MOMENT", title: "When will you wear it most?", options: ["Day", "Night"] as Daypart[] },
  { key: "occasion" as const, eyebrow: "04 · THE SETTING", title: "Where should it shine?", options: ["Office", "Everyday", "Date", "Events", "Formal"] as Occasion[] },
];

function scoreProduct(product: Product, answers: Answers) {
  let score = 0;
  if (answers.gender) {
    if (answers.gender === "Any") score += 1;
    else if (product.category === answers.gender) score += 5;
    else if (product.category === "Unisex") score += 2;
  }
  if (answers.style && product.quizStyles.includes(answers.style)) score += 6;
  if (answers.daypart && product.dayparts.includes(answers.daypart)) score += 3;
  if (answers.occasion && product.occasions.includes(answers.occasion)) score += 4;
  if (product.bestSeller) score += 0.5;
  return score;
}

export default function ScentFinder({ onSelect }: { onSelect: (product: Product) => void }) {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Answers>({});
  const complete = step >= questions.length;

  const recommendations = useMemo(() => products
    .map((product) => ({ product, score: scoreProduct(product, answers) }))
    .sort((a, b) => b.score - a.score || Number(Boolean(b.product.bestSeller)) - Number(Boolean(a.product.bestSeller)))
    .slice(0, 3)
    .map((entry) => entry.product), [answers]);

  const answer = (value: string) => {
    const question = questions[step];
    setAnswers((current) => ({ ...current, [question.key]: value }));
    window.setTimeout(() => setStep((current) => current + 1), 170);
  };

  const restart = () => { setAnswers({}); setStep(0); };

  return (
    <section className="scent-finder" id="scent-finder" aria-labelledby="scent-finder-title">
      <div className="scent-finder-aura aura-one" aria-hidden="true" />
      <div className="scent-finder-aura aura-two" aria-hidden="true" />
      <div className="scent-finder-intro reveal" data-reveal>
        <p className="kicker">THE SERAAN SCENT ATELIER</p>
        <h2 id="scent-finder-title">Find the fragrance<br /><em>that feels like you.</em></h2>
        <p>Four choices. Twelve signatures. A personal edit made in seconds.</p>
      </div>

      <div className="scent-finder-stage reveal" data-reveal>
        <div className="scent-finder-progress" aria-label={`Scent finder progress ${Math.min(step, questions.length)} of ${questions.length}`}>
          {questions.map((_, index) => <span key={index} className={index < step ? "done" : index === step && !complete ? "active" : ""} />)}
        </div>

        {!complete ? (
          <div className="scent-question" key={step}>
            <p>{questions[step].eyebrow}</p>
            <h3>{questions[step].title}</h3>
            <div className="scent-answer-grid">
              {questions[step].options.map((option) => <button type="button" key={option} onClick={() => answer(option)}><span>{option}</span><UiIcon name="sparkle" className="scent-option-icon" /></button>)}
            </div>
            {step > 0 && <button className="scent-back" type="button" onClick={() => setStep((current) => Math.max(0, current - 1))}><UiIcon name="diamond" /> PREVIOUS QUESTION</button>}
          </div>
        ) : (
          <div className="scent-results">
            <div className="scent-results-head"><div><p>YOUR SERAAN EDIT</p><h3>Three scents chosen for you.</h3></div><button type="button" onClick={restart}>START AGAIN</button></div>
            <div className="scent-results-grid">
              {recommendations.map((product, index) => (
                <article key={product.name} className="scent-result-card">
                  <div className="scent-result-rank">0{index + 1}</div>
                  <button type="button" className="scent-result-image" onClick={() => onSelect(product)} aria-label={`Explore ${product.name}`}><Image src={product.image} alt={`Seraan ${product.name}`} fill unoptimized sizes="(max-width: 700px) 80vw, 28vw" /></button>
                  <div><p>{product.family.toUpperCase()} · {product.category.toUpperCase()}</p><h4>{product.name}</h4><span>{product.character}</span><strong>FROM {money(product.price40)}</strong></div>
                  <button className="scent-result-cta" type="button" onClick={() => onSelect(product)}>DISCOVER</button>
                </article>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
