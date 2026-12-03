import { describe, expect, it } from 'vitest'
import { newCard } from '../../core/srs'
import type { ArticleMeta, ArticleTerm } from '../../core/types'
import {
  buildReadingWordCard,
  extractSentenceForTerm,
  groupArticlesBySubject,
  readingTermId,
  splitParagraphByTerms,
} from './readHelpers'

describe('reading term highlighter and helpers', () => {
  it('matches terms case-insensitively and preserves original text casing', () => {
    const terms: ArticleTerm[] = [
      { term: 'cache hit', vi: 'trúng cache' },
      { term: 'instruction', vi: 'lệnh máy' },
    ]
    const segs = splitParagraphByTerms('A Cache Hit speeds up an INSTRUCTION quickly.', terms)
    expect(segs).toEqual([
      { kind: 'text', text: 'A ' },
      { kind: 'term', text: 'Cache Hit', term: terms[0] },
      { kind: 'text', text: ' speeds up an ' },
      { kind: 'term', text: 'INSTRUCTION', term: terms[1] },
      { kind: 'text', text: ' quickly.' },
    ])
  })

  it('prefers the longest matching term when terms overlap', () => {
    const terms: ArticleTerm[] = [
      { term: 'cache', vi: 'bộ nhớ đệm' },
      { term: 'cache line', vi: 'khối cache' },
      { term: 'memory', vi: 'bộ nhớ' },
      { term: 'memory hierarchy', vi: 'phân cấp bộ nhớ' },
    ]
    const segs = splitParagraphByTerms('A cache line sits inside the memory hierarchy of cache.', terms)
    const matched = segs.filter(s => s.kind === 'term').map(s => s.text)
    expect(matched).toEqual(['cache line', 'memory hierarchy', 'cache'])
  })

  it('never breaks words when a term is a substring of a longer word', () => {
    const terms: ArticleTerm[] = [
      { term: 'hit', vi: 'trúng' },
      { term: 'cache', vi: 'bộ nhớ đệm' },
      { term: 'ram', vi: 'RAM' },
    ]
    const segs = splitParagraphByTerms(
      'Programmers cached architecture hits, not a direct hit or RAM.',
      terms,
    )
    const matched = segs.filter(s => s.kind === 'term').map(s => s.text)
    expect(matched).toEqual(['hit', 'RAM'])
  })

  it('handles punctuation next to terms and empty inputs safely', () => {
    const terms: ArticleTerm[] = [{ term: 'hit rate', vi: 'tỉ lệ trúng' }]
    expect(splitParagraphByTerms('', terms)).toEqual([])
    expect(splitParagraphByTerms('Hello world.', [])).toEqual([{ kind: 'text', text: 'Hello world.' }])
    const segs = splitParagraphByTerms('We measure (hit rate), then optimize hit rate!', terms)
    expect(segs.filter(s => s.kind === 'term').map(s => s.text)).toEqual(['hit rate', 'hit rate'])
  })

  it('extracts the exact containing sentence for a term', () => {
    const p =
      'First sentence is short. When data is missing, we have a cache miss! Third sentence follows.'
    expect(extractSentenceForTerm(p, 'cache miss')).toBe(
      'When data is missing, we have a cache miss!',
    )
  })

  it('creates reading word cards with vocab slug and preserves existing SRS progress', () => {
    expect(readingTermId('Memory Hierarchy')).toBe('w-memory-hierarchy')
    const term: ArticleTerm = {
      term: 'cache miss',
      vi: 'trượt cache',
      ipa: '/kæʃ mɪs/',
      pos: 'n',
      note: 'lấy từ tầng chậm hơn',
    }

    const fresh = buildReadingWordCard(term, 'We have a cache miss.', undefined, 1000)
    expect(fresh.id).toBe('w-cache-miss')
    expect(fresh.kind).toBe('word')
    expect(fresh.source).toBe('reading')
    expect(fresh.example).toBe('We have a cache miss.')
    expect('exampleVi' in fresh).toBe(false)

    const existing = newCard(
      { id: 'w-cache-miss', kind: 'word', en: 'cache miss', vi: 'trượt cache', source: 'vocab', level: 4, due: 999999 },
      500,
    )
    const merged = buildReadingWordCard(term, 'We have a cache miss.', existing, 2000)
    expect(merged.level).toBe(4)
    expect(merged.due).toBe(999999)
    expect(merged.source).toBe('vocab')
    expect(merged.ipa).toBe('/kæʃ mɪs/')
  })

  it('groups articles dynamically by subject in order', () => {
    const list: ArticleMeta[] = [
      { id: 'b', title: 'B', titleVi: 'B', subject: 'prob-stat', level: 'B2', emoji: '🎲', minutes: 5, order: 1 },
      { id: 'a2', title: 'A2', titleVi: 'A2', subject: 'comp-arch', level: 'B1', emoji: '⚡', minutes: 4, order: 2 },
      { id: 'a1', title: 'A1', titleVi: 'A1', subject: 'comp-arch', level: 'B1', emoji: '⚡', minutes: 4, order: 1 },
    ]
    const groups = groupArticlesBySubject(list)
    expect(groups.map(g => g.subject)).toEqual(['comp-arch', 'prob-stat'])
    expect(groups[0].label).toBe('Kiến trúc máy tính')
    expect(groups[0].articles.map(a => a.id)).toEqual(['a1', 'a2'])
  })
})
