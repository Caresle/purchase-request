import { describe, expect, it } from 'vitest'
import { en } from './locales/en'
import { es } from './locales/es'

type Tree = { [k: string]: string | Tree }

function flatten(tree: Tree, prefix = ''): Record<string, string> {
  return Object.entries(tree).reduce<Record<string, string>>((out, [k, v]) => {
    const key = prefix ? `${prefix}.${k}` : k
    return typeof v === 'string' ? { ...out, [key]: v } : { ...out, ...flatten(v, key) }
  }, {})
}

const placeholders = (s: string) => [...s.matchAll(/\{\{(\w+)\}\}|<(\w+)>/g)].map((m) => m[0]).sort()

describe('translations', () => {
  const EN = flatten(en)
  const ES = flatten(es as Tree)

  it('have the same keys in both languages', () => {
    expect(Object.keys(ES).sort()).toEqual(Object.keys(EN).sort())
  })

  it('have no empty strings', () => {
    expect(Object.entries(ES).filter(([, v]) => !v.trim())).toEqual([])
    expect(Object.entries(EN).filter(([, v]) => !v.trim())).toEqual([])
  })

  it('use the same {{placeholders}} and <tags> in both languages', () => {
    const mismatched = Object.keys(EN).filter((k) => placeholders(EN[k]).join() !== placeholders(ES[k] ?? '').join())
    expect(mismatched).toEqual([])
  })
})
