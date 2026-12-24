'use client';
/** 내 고민과 제품을 잇는 그림. 거울 전구처럼, 도움이 될 수 있는 성분이 있으면 불이 켜집니다. */
import { useState } from 'react';
import { PencilSimple } from '@phosphor-icons/react';
import { coverage, goalsOf, type Benefits } from '@/lib/benefits';
import { categoryLabel } from '@/lib/config';
import type { Profile, SavedItem } from '@/lib/types';
import { ProductArt } from './art/ProductArt';

/** 제품 하나가 내 고민 가운데 몇 개에 맞는지 */
export function GoalBulbs({ benefits, profile, onEdit }: { benefits: Benefits; profile: Profile | null; onEdit: () => void }) {
  if (!benefits.applies) return null;
  if (!profile)
    return (
      <div className="skin-map ask">
        <p>내 고민을 고르면 이 제품이 맞는지 전구로 보여 드려요.</p>
        <button className="map-btn" onClick={onEdit}>
          내 고민 고르기
        </button>
      </div>
    );
  const goals = goalsOf(profile).map((g) => ({ ...g, on: benefits.helps.some((h) => h.id === g.id) }));
  const known = goals.filter((g) => g.known);
  return (
    <div className="skin-map">
      <div className="map-head">
        <p className="map-title">{known.length ? `내 고민 ${known.length}개 중 ${goals.filter((g) => g.on).length}개에 맞는 성분이 있어요` : '고른 고민은 아직 성분 근거를 모으지 못했어요'}</p>
        <button className="map-edit" onClick={onEdit}>
          <PencilSimple size={14} weight="bold" aria-hidden /> 내 고민 바꾸기
        </button>
      </div>
      <ul className="bulbs">
        {goals.map((g) => (
          <li key={g.id} className={g.on ? 'on' : ''}>
            <span className="bulb" aria-hidden />
            {g.label}
            <span className="sr">{g.on ? ': 맞는 성분 있음' : g.known ? ': 맞는 성분을 찾지 못함' : ''}</span>
            {!g.known && <small>근거 없음</small>}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** 가진 제품 전체가 내 고민을 어떻게 나눠 맡고 있는지. 고민을 누르면 화장대 위의 그 제품이 앞으로 나옵니다. */
export function SkinMap({ saved, profile, onEdit, onGlow }: { saved: SavedItem[]; profile: Profile | null; onEdit: () => void; onGlow: (ids: string[]) => void }) {
  const [open, setOpen] = useState<string | null>(null);
  if (!saved.some((s) => s.status === 'own')) return null;
  if (!profile)
    return (
      <section className="skin-map ask" aria-label="내 고민 지도">
        <p>내 고민을 고르면, 가진 제품이 어떤 고민을 맡고 있는지 한눈에 보여 드려요.</p>
        <button className="map-btn" onClick={onEdit}>
          내 고민 고르기
        </button>
      </section>
    );
  const map = coverage(profile, saved);
  return (
    <section className="skin-map" aria-labelledby="map-title">
      <div className="map-head">
        <h3 id="map-title" className="map-title">
          내 고민을 맡은 제품
        </h3>
        <button className="map-edit" onClick={onEdit}>
          <PencilSimple size={14} weight="bold" aria-hidden /> 내 고민 바꾸기
        </button>
      </div>
      <ul className="map-rows">
        {map.rows.map((r) => {
          const on = r.items.length > 0;
          const pressed = on && open === r.id;
          return (
            <li key={r.id} className={on ? 'on' : ''}>
              <button
                disabled={!on}
                aria-expanded={on ? pressed : undefined}
                onClick={() => {
                  setOpen(pressed ? null : r.id);
                  onGlow(pressed ? [] : r.items.map((x) => x.item.productId));
                }}
              >
                <span className="bulb" aria-hidden />
                <span className="map-label">{r.label}</span>
                <span className="map-arts" aria-hidden>
                  {r.items.slice(0, 5).map((x) => (
                    <ProductArt key={x.item.productId} category={x.item.category} id={x.item.productId} size={22} />
                  ))}
                </span>
                <span className="map-n">{on ? (r.items.length > 1 ? `${r.items.length}개가 함께` : '1개') : r.known ? '찾지 못했어요' : '근거 없음'}</span>
              </button>
              {pressed && (
                <ul className="map-names">
                  {r.items.map((x) => (
                    <li key={x.item.productId}>
                      <b>{x.item.name}</b> {x.by.join(', ')}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
      {map.scented.length > 0 && (
        <p className="map-note strong">
          향 성분이 든 제품: {map.scented.map((s) => s.name).join(', ')}
        </p>
      )}
      <p className="map-note">
        성분 연구로 본 것이라 효과를 보장하지 않아요.
        {map.unknown.length > 0 && ` 전성분을 모르는 ${map.unknown.length}개는 넣지 못했어요.`}
        {map.skipped.length > 0 && ` ${[...new Set(map.skipped.map((s) => categoryLabel(s.category)))].join(', ')} 제품에는 이 연구를 적용하지 않았어요.`}
      </p>
    </section>
  );
}
