"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { unitMeta, words, type Word } from "./data";
import { wordDetails } from "./vocab-details";

type Mode = "mixed" | "catch" | "meaning" | "listen" | "spell";
type RoundType = Exclude<Mode, "mixed">;
type Phase = "setup" | "playing" | "result";
type Question = { word: Word; type: RoundType; options: Word[] };
type Progress = { totalCorrect: number; bestScore: number; wrong: string[] };

const ROUND_COUNT = 10;
const emptyProgress: Progress = { totalCorrect: 0, bestScore: 0, wrong: [] };
const publicUrl = (path: string) => typeof document === "undefined"
  ? `/${path}`
  : new URL(path, document.baseURI).toString();
const xiaoxiaoAudio = new Map(
  words.map((word, index) => [word.en, publicUrl(`audio/xiaoxiao/w${String(index + 1).padStart(3, "0")}.mp3`)]),
);

const shuffle = <T,>(items: T[]) => [...items].sort(() => Math.random() - 0.5);
const clean = (value: string) => value
  .toLowerCase()
  .replace(/[’‘]/g, "'")
  .replace(/[….,!?，。！；;:：]/g, "")
  .replace(/\s+/g, " ")
  .trim();

function makeQuestions(pool: Word[], mode: Mode): Question[] {
  const picks = shuffle(pool).slice(0, Math.min(ROUND_COUNT, pool.length));
  const types: RoundType[] = ["catch", "meaning", "listen", "spell"];
  return picks.map((word, index) => {
    const type = mode === "mixed" ? types[index % types.length] : mode;
    const sameUnit = pool.filter((item) => item.unit === word.unit && item.en !== word.en);
    const fallback = pool.filter((item) => item.en !== word.en);
    const distractors = shuffle(sameUnit.length >= 3 ? sameUnit : fallback).slice(0, 3);
    return { word, type, options: shuffle([word, ...distractors]) };
  });
}

function getDetail(word: Word) {
  return wordDetails[word.en];
}

export default function Home() {
  const [phase, setPhase] = useState<Phase>("setup");
  const [unit, setUnit] = useState(0);
  const [mode, setMode] = useState<Mode>("catch");
  const [questions, setQuestions] = useState<Question[]>([]);
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [hearts, setHearts] = useState(3);
  const [answer, setAnswer] = useState("");
  const [status, setStatus] = useState<"idle" | "correct" | "wrong">("idle");
  const [hint, setHint] = useState(false);
  const [progress, setProgress] = useState<Progress>(emptyProgress);
  const [sessionWrong, setSessionWrong] = useState<Word[]>([]);
  const [isReview, setIsReview] = useState(false);
  const [showBank, setShowBank] = useState(false);
  const [timeLeft, setTimeLeft] = useState(8);
  const [lastGain, setLastGain] = useState(0);
  const activeAudio = useRef<HTMLAudioElement | null>(null);
  const unitContent = useRef<HTMLElement | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("word-planet-progress");
      if (saved) setProgress({ ...emptyProgress, ...JSON.parse(saved) });
    } catch { /* Keep the game playable if storage is unavailable. */ }
  }, []);

  const selectedPool = useMemo(
    () => unit === 0 ? words : words.filter((word) => word.unit === unit),
    [unit],
  );
  const selectedUnit = unit === 0 ? null : unitMeta[unit - 1];
  const current = questions[index];
  const percent = questions.length ? ((index + (status !== "idle" ? 1 : 0)) / questions.length) * 100 : 0;
  const masteredPercent = Math.min(100, Math.round((progress.totalCorrect / words.length) * 100));

  const saveProgress = (next: Progress) => {
    setProgress(next);
    try { localStorage.setItem("word-planet-progress", JSON.stringify(next)); } catch { /* no-op */ }
  };

  const browserVoiceFallback = (text: string) => {
    if (!("speechSynthesis" in window)) return;
    speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text.replace("…", ""));
    const voices = speechSynthesis.getVoices();
    utterance.voice = voices.find((voice) => voice.lang === "en-GB") || voices.find((voice) => voice.lang.startsWith("en")) || null;
    utterance.lang = utterance.voice?.lang || "en-GB";
    utterance.rate = 0.72;
    speechSynthesis.speak(utterance);
  };

  const speak = (text: string) => {
    activeAudio.current?.pause();
    speechSynthesis?.cancel?.();
    const source = xiaoxiaoAudio.get(text);
    if (!source) {
      browserVoiceFallback(text);
      return;
    }
    const audio = new Audio(source);
    audio.preload = "auto";
    audio.addEventListener("error", () => browserVoiceFallback(text), { once: true });
    activeAudio.current = audio;
    void audio.play().catch(() => browserVoiceFallback(text));
  };

  const begin = (review = false, selectedMode: Mode = mode) => {
    let pool = selectedPool;
    if (review) {
      const wrongSet = new Set(progress.wrong);
      pool = words.filter((word) => wrongSet.has(word.en));
      if (!pool.length) return;
    }
    setQuestions(makeQuestions(pool, selectedMode));
    setIndex(0);
    setScore(0);
    setStreak(0);
    setBestStreak(0);
    setHearts(3);
    setAnswer("");
    setStatus("idle");
    setHint(false);
    setTimeLeft(8);
    setLastGain(0);
    setSessionWrong([]);
    setIsReview(review);
    setPhase("playing");
    setShowBank(false);
  };

  const finish = (finalScore: number) => {
    const next = { ...progress, bestScore: Math.max(progress.bestScore, finalScore) };
    saveProgress(next);
    setPhase("result");
  };

  const mark = (isCorrect: boolean, value: string) => {
    if (!current || status !== "idle") return;
    setAnswer(value);
    const nextWrong = new Set(progress.wrong);
    if (isCorrect) {
      const nextStreak = streak + 1;
      const earned = 10 + Math.min(10, nextStreak * 2) + (current.type === "catch" ? timeLeft : 0);
      setLastGain(earned);
      setScore((old) => old + earned);
      setStreak(nextStreak);
      setBestStreak((old) => Math.max(old, nextStreak));
      nextWrong.delete(current.word.en);
      saveProgress({ ...progress, totalCorrect: progress.totalCorrect + 1, wrong: [...nextWrong] });
      setStatus("correct");
      speak(current.word.en);
    } else {
      setLastGain(0);
      setStreak(0);
      setHearts((old) => Math.max(0, old - 1));
      nextWrong.add(current.word.en);
      saveProgress({ ...progress, wrong: [...nextWrong] });
      setSessionWrong((old) => old.some((item) => item.en === current.word.en) ? old : [...old, current.word]);
      setStatus("wrong");
    }
  };

  const choose = (word: Word) => {
    const englishChoice = current.type === "meaning" || current.type === "catch";
    const isCorrect = englishChoice ? word.en === current.word.en : word.zh === current.word.zh;
    mark(isCorrect, englishChoice ? word.en : word.zh);
  };

  const submitSpelling = (event: FormEvent) => {
    event.preventDefault();
    if (!answer.trim()) return;
    mark(clean(answer) === clean(current.word.en), answer.trim());
  };

  const next = () => {
    const last = index >= questions.length - 1;
    const outOfHearts = hearts === 0;
    if (last || outOfHearts) {
      finish(score);
      return;
    }
    setIndex((old) => old + 1);
    setAnswer("");
    setStatus("idle");
    setHint(false);
    setTimeLeft(8);
    setLastGain(0);
  };

  useEffect(() => {
    if (phase !== "playing" || current?.type !== "catch" || status !== "idle") return;
    if (timeLeft <= 0) {
      mark(false, "时间到");
      return;
    }
    const timer = window.setTimeout(() => setTimeLeft((old) => old - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [phase, current?.type, status, timeLeft]);

  useEffect(() => {
    if (!selectedUnit) return;
    unitContent.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [selectedUnit]);

  useEffect(() => {
    const keyHandler = (event: KeyboardEvent) => {
      if (phase !== "playing" || !current) return;
      if (status !== "idle" && event.key === "Enter") next();
      if (status === "idle" && current.type !== "spell" && ["1", "2", "3", "4"].includes(event.key)) {
        choose(current.options[Number(event.key) - 1]);
      }
    };
    window.addEventListener("keydown", keyHandler);
    return () => window.removeEventListener("keydown", keyHandler);
  });

  const returnHome = () => {
    activeAudio.current?.pause();
    speechSynthesis?.cancel?.();
    setPhase("setup");
    setStatus("idle");
  };

  if (phase === "setup") {
    return (
      <main className="app-shell setup-page">
        <header className="topbar">
          <div className="brand"><span>W</span><div><b>WORD PLANET</b><small>沪教牛津 · 六上英语</small></div></div>
          <div className="topbar-actions"><span className="voice-badge">● 晓晓慢速发音</span><button className="bank-button" onClick={() => setShowBank(true)}>☰ 单词库 <b>93</b></button></div>
        </header>

        <section className="hero-panel">
          <div className="orbit orbit-one" /><div className="orbit orbit-two" />
          <div className="hero-copy">
            <p className="eyebrow">六年级上册 · 单词闯关</p>
            <h1>登上单词星球，<br /><em>把 93 个单词装进脑袋！</em></h1>
            <p>每轮只要 5 分钟。抓星球、听晓晓发音、拼单词，答错的词会自动进入错词复习。</p>
            <div className="hero-stats">
              <div><strong>6</strong><span>个主题单元</span></div>
              <div><strong>{progress.totalCorrect}</strong><span>累计答对</span></div>
              <div><strong>{progress.bestScore}</strong><span>最高能量</span></div>
            </div>
          </div>
          <div className="planet-scene" aria-label="单词星球装饰">
            <div className="star star-a">✦</div><div className="star star-b">✦</div><div className="star star-c">✧</div>
            <div className="planet"><span>ABC</span><i>READY?</i></div>
            <div className="satellite">🚀</div>
            <div className="word-moon moon-a">hello</div><div className="word-moon moon-b">friend</div>
          </div>
        </section>

        <section className="mission-panel" aria-labelledby="mission-title">
          <div className="mission-head">
            <div><p>CHOOSE YOUR MISSION</p><h2 id="mission-title">选择今天的闯关任务</h2></div>
            <div className="mastery"><span>探索进度</span><b>{masteredPercent}%</b><i><em style={{ width: `${masteredPercent}%` }} /></i></div>
          </div>

          <div className="unit-grid">
            <button className={`unit-card all-card ${unit === 0 ? "selected" : ""}`} onClick={() => setUnit(0)}>
              <span>🌍</span><small>全册挑战</small><strong>全部 93 词</strong><em>六大主题混合出题</em><b>推荐</b>
            </button>
            {unitMeta.map((item) => (
              <button
                key={item.no}
                className={`unit-card ${unit === item.no ? "selected" : ""}`}
                style={{ "--unit": item.color } as React.CSSProperties}
                aria-expanded={unit === item.no}
                aria-controls={`unit-content-${item.no}`}
                onClick={() => setUnit(item.no)}
              >
                <span>{item.icon}</span><small>UNIT {item.no}</small><strong>{item.title}</strong><em>{words.filter((word) => word.unit === item.no).length} 个词 · 点击打开</em>
              </button>
            ))}
          </div>

          {selectedUnit && (
            <section
              ref={unitContent}
              id={`unit-content-${selectedUnit.no}`}
              className="unit-content-panel"
              style={{ "--unit": selectedUnit.color } as React.CSSProperties}
              aria-live="polite"
            >
              <div className="unit-content-head">
                <span className="unit-content-icon">{selectedUnit.icon}</span>
                <div>
                  <small>UNIT {selectedUnit.no} · 已打开</small>
                  <h3>{selectedUnit.title}</h3>
                  <p>{selectedUnit.question}</p>
                </div>
                <button onClick={() => begin(false)}>开始本单元闯关 <span>→</span></button>
              </div>
              <div className="unit-words">
                <div className="unit-words-title">
                  <strong>本单元词汇 · {selectedPool.length} 个</strong>
                  <span>点击任意单词，听晓晓慢速发音</span>
                </div>
                <div className="unit-word-grid">
                  {selectedPool.map((word) => (
                    <button key={word.en} onClick={() => speak(word.en)} aria-label={`播放 ${word.en} 的发音`}>
                      <span className="word-audio">♪</span>
                      <span><strong>{word.en}</strong><small>{word.zh}</small></span>
                    </button>
                  ))}
                </div>
              </div>
            </section>
          )}

          <div className="mode-row" aria-label="选择玩法，点击卡片立即开始">
            {([
              ["mixed", "🎲", "混合闯关", "捕捉 + 选义 + 听音 + 拼写"],
              ["catch", "🪐", "星星捕手", "8 秒内抓住正确单词"],
              ["meaning", "⚡", "闪电选义", "看中文，选英文"],
              ["listen", "🎧", "听音辨词", "听发音，选中文"],
              ["spell", "⌨️", "拼写挑战", "根据词义拼单词"],
            ] as [Mode, string, string, string][]).map(([id, icon, title, note]) => (
              <button
                key={id}
                aria-pressed={mode === id}
                aria-label={`${title}：${note}，点击开始`}
                className={mode === id ? "active" : ""}
                onClick={() => { setMode(id); begin(false, id); }}
              >
                <span>{icon}</span><div><strong>{title}</strong><small>{note}</small></div><b>{id === "catch" ? "互动 · 点击开始" : "点击开始"}</b>
              </button>
            ))}
          </div>

          <div className="start-row">
            <button className="start-button" onClick={() => begin(false)}>开始 10 题闯关 <span>→</span></button>
            {progress.wrong.length > 0 && <button className="review-button" onClick={() => begin(true)}>↻ 复习 {progress.wrong.length} 个错词</button>}
          </div>
        </section>

        <footer>词汇与音标来自你提供的单词表 · 音频由 edge-tts / zh-CN-XiaoxiaoNeural 生成 · 学习记录仅保存在当前设备</footer>
        {showBank && <WordBank onClose={() => setShowBank(false)} speak={speak} />}
      </main>
    );
  }

  if (phase === "result") {
    const answered = Math.min(index + 1, questions.length);
    const rightCount = Math.max(0, answered - sessionWrong.length);
    const stars = rightCount >= 9 ? 3 : rightCount >= 7 ? 2 : 1;
    return (
      <main className="result-page">
        <div className="result-card">
          <div className="confetti" aria-hidden="true">✦　●　▲　✦　●</div>
          <p className="eyebrow">MISSION COMPLETE</p>
          <div className="result-planet">🏆</div>
          <h1>{hearts === 0 ? "能量补给时间！" : "闯关完成！"}</h1>
          <p>{rightCount >= 8 ? "太棒了，你的单词雷达非常灵敏。" : "再复习一轮，记忆会更牢。"}</p>
          <div className="stars" aria-label={`${stars} 星成绩`}>{[1, 2, 3].map((n) => <span key={n} className={n <= stars ? "lit" : ""}>★</span>)}</div>
          <div className="result-stats">
            <div><small>本轮能量</small><strong>{score}</strong></div>
            <div><small>答对</small><strong>{rightCount}<i>/{answered}</i></strong></div>
            <div><small>最高连击</small><strong>{bestStreak}<i>×</i></strong></div>
          </div>
          {sessionWrong.length > 0 && <div className="mistake-list"><b>这几个词值得再看一眼：</b><p>{sessionWrong.map((word) => word.en).join(" · ")}</p></div>}
          <div className="result-actions">
            {sessionWrong.length > 0 && <button onClick={() => { setPhase("setup"); setTimeout(() => begin(true), 0); }}>只练错词</button>}
            <button className="primary" onClick={() => begin(isReview)}>再来一轮</button>
            <button onClick={returnHome}>返回任务站</button>
          </div>
        </div>
      </main>
    );
  }

  const detail = getDetail(current.word);
  const prompt = current.type === "meaning" || current.type === "catch" ? current.word.zh : current.type === "spell" ? current.word.zh : "听一听：这个词是什么意思？";
  const feedbackTitle = status === "correct" ? `抓到了！能量 +${lastGain}` : answer === "时间到" ? "时间到！正确答案是：" : "差一点，正确答案是：";

  return (
    <main className="game-page" style={{ "--unit": unitMeta[current.word.unit - 1].color } as React.CSSProperties}>
      <header className="game-topbar">
        <button onClick={returnHome} aria-label="退出本轮">×</button>
        <div className="round-progress"><span><i style={{ width: `${percent}%` }} /></span><small>{index + 1} / {questions.length}</small></div>
        <div className="hearts" aria-label={`剩余 ${hearts} 点能量`}>{[1, 2, 3].map((n) => <span key={n} className={n <= hearts ? "full" : ""}>♥</span>)}</div>
        <div className="score-pill">⚡ {score}</div>
      </header>

      <section className="question-wrap">
        <div className="question-meta"><span>{current.type === "catch" ? "星星捕手" : current.type === "meaning" ? "闪电选义" : current.type === "listen" ? "听音辨词" : "拼写挑战"}</span><b>🔥 {streak} 连击</b></div>
        <article className={`question-card ${status}`}>
          <div className="unit-ribbon">UNIT {current.word.unit} · {unitMeta[current.word.unit - 1].title}</div>
          {current.type === "listen" ? (
            <div className="listen-prompt">
              <button onClick={() => speak(current.word.en)} aria-label="播放单词发音"><span>♪</span></button>
              <div><small>晓晓慢速发音</small><strong>听清楚了吗？</strong><em>edge-tts · -12% 语速 · 可反复播放</em></div>
            </div>
          ) : (
            <div className="text-prompt">
              <small>{current.type === "spell" ? "请拼出这个词" : current.type === "catch" ? "在倒计时内抓住正确的单词星球" : "请选择对应的英文"}</small>
              <h1>{prompt}</h1>
              {current.type === "spell" && <p>{detail?.ipa || ""}</p>}
              {current.type === "catch" && <div className={`timer-chip ${timeLeft <= 3 ? "danger" : ""}`}><b>{timeLeft}</b><span>秒</span><i><em style={{ width: `${(timeLeft / 8) * 100}%` }} /></i></div>}
            </div>
          )}

          {current.type === "spell" ? (
            <form className="spell-form" onSubmit={submitSpelling}>
              <label htmlFor="spelling">你的答案</label>
              <input id="spelling" autoFocus autoComplete="off" disabled={status !== "idle"} value={answer} onChange={(event) => setAnswer(event.target.value)} placeholder="在这里输入英文…" />
              {hint && <p className="hint-line">提示：{current.word.en.split(" ").map((part) => `${part[0]}${"_".repeat(Math.max(1, part.length - 1))}`).join("  ")}</p>}
              <div><button type="button" className="hint-button" onClick={() => setHint(true)} disabled={hint || status !== "idle"}>💡 给我提示</button><button className="check-button" disabled={!answer.trim() || status !== "idle"}>检查答案</button></div>
            </form>
          ) : (
            <div className={current.type === "catch" ? "catch-arena" : "options-grid"}>
              {current.options.map((word, optionIndex) => {
                const englishChoice = current.type === "meaning" || current.type === "catch";
                const value = englishChoice ? word.en : word.zh;
                const correctValue = englishChoice ? current.word.en : current.word.zh;
                const chosen = answer === value;
                const className = status !== "idle" && value === correctValue ? "correct" : status === "wrong" && chosen ? "wrong" : "";
                const bubbleStyle = current.type === "catch" ? { "--bubble": optionIndex, "--delay": `${optionIndex * -.55}s` } as React.CSSProperties : undefined;
                return <button key={`${word.en}-${optionIndex}`} style={bubbleStyle} className={className} disabled={status !== "idle"} onClick={() => choose(word)}><kbd>{optionIndex + 1}</kbd><span>{value}</span>{className === "correct" && <b>✓</b>}{className === "wrong" && <b>×</b>}</button>;
              })}
            </div>
          )}
        </article>
      </section>

      {status !== "idle" && (
        <aside className={`feedback-bar ${status}`}>
          <div className="feedback-icon">{status === "correct" ? "✓" : "!"}</div>
          <div><small>{feedbackTitle}</small><strong>{current.word.en}</strong><span>{detail?.ipa} · {current.word.zh}</span></div>
          <button onClick={next}>{index === questions.length - 1 || hearts === 0 ? "查看成绩" : "下一题"} <span>→</span></button>
        </aside>
      )}
    </main>
  );
}

function WordBank({ onClose, speak }: { onClose: () => void; speak: (text: string) => void }) {
  const [bankUnit, setBankUnit] = useState(1);
  const [query, setQuery] = useState("");
  const shown = words.filter((word) => word.unit === bankUnit && `${word.en} ${word.zh}`.toLowerCase().includes(query.toLowerCase()));
  return (
    <div className="bank-backdrop" role="dialog" aria-modal="true" aria-label="单词库">
      <section className="bank-panel">
        <header><div><p>WORD BANK</p><h2>93 词随身查</h2></div><button onClick={onClose} aria-label="关闭">×</button></header>
        <input className="bank-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索英文或中文…" />
        <nav>{unitMeta.map((item) => <button key={item.no} className={bankUnit === item.no ? "active" : ""} onClick={() => setBankUnit(item.no)}>U{item.no}</button>)}</nav>
        <div className="bank-list">
          {shown.map((word) => <article key={word.en}><button onClick={() => speak(word.en)}>♪</button><div><strong>{word.en}</strong><small>{getDetail(word)?.ipa}</small></div><span>{word.zh}</span></article>)}
        </div>
      </section>
    </div>
  );
}
