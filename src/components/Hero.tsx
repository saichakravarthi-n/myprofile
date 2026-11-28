"use client";

import Image from "next/image";
import Link from "next/link";
import { profile } from "@/data/profile";
import { requestVoice } from "@/lib/voice";
import { Stage } from "./Stage";

export function Hero() {
  return (
    <section id="top" className="hero-stage">
      <Stage />
      <div className="hero-veil" aria-hidden="true" />
      <div className="container hero-layout">
        <div className="portrait-stage">
          <div className="portrait-card">
            <Image
              src="/images/sai-portrait.jpg"
              alt={`${profile.name}, professional portrait`}
              fill
              priority
              loading="eager"
              sizes="(max-width: 1024px) 86vw, 420px"
              className="portrait-photo"
              style={{
                objectFit: "cover",
                objectPosition: "46% 22%",
                transform: "scale(1.14)",
                filter: "brightness(1.14) contrast(1.06)",
              }}
            />
            <div className="portrait-sheen" aria-hidden="true" />
          </div>
          <ul className="float-chips">
            {profile.stats.map((stat) => (
              <li key={stat.label}>
                <strong>{stat.value}</strong>
                <span>{stat.label}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="hero-copy">
          <p className="hero-kicker">{profile.location}</p>
          <h1 className="display hero-title">
            <span>Sai</span>
            <span>Chakravarthi</span>
          </h1>
          <p className="hero-role">{profile.title} at bigbasket</p>
          <p className="hero-line">
            Backend and microservices for real-time data platforms. Python, Django, and Node.js.
          </p>
          <div className="hero-actions">
            <Link href="/#work" className="btn btn-primary">
              View my work
            </Link>
            <button type="button" className="btn btn-ghost" onClick={() => requestVoice("intro")}>
              Hear my intro
            </button>
            <a href={`mailto:${profile.email}`} className="btn btn-ghost">
              Contact me
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
