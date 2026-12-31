import { describe, expect, it } from 'vitest'
import { cardDigits, parseAmount, parseCsv, parseDate, readStatement, type Tx } from './csv'
import { cleanName, DEFAULT_STORES, hasAlias, matchStore, splitVia } from './stores'
import { people, returns, splitPayment } from './owed'
import { breakdown, cycleEnding, recentCycles } from './statements'
import { venmoNotes } from './venmo'
import { creditCandidates, familyTotals, partsOf, parseTags, returnOf, sortAll, sortTx, totalsBy } from './sort'

const BANK = [
  'Date\tABA Num\tCurrency\tAccount Num\tAccount Name\tBeginning Balance\tDeposits and Other Credits\tChecks and Other Debits\tEnding Balance',
  '11/13/2026\tXxxxxx\tUSD\tXxxxxx\tSIMPLY RIGHT CHECKING\t1000\t1000\t-1000\t0',
  '',
  'Date\tABA Num\tCurrency\tAccount Num\tAccount Name\tDescription\tBAI Code\tAmount\tSerial Num\tRef Num',
  '11/12/2026\tXxxxxx\tUSD\tXxxxxx\tSIMPLY RIGHT CHECKING\tTARGET CARD SRVC PAYMENT\t\t-10.00\tXxxxxx\t',
  '11/13/2026\tXxxxxx\tUSD\tXxxxxx\tSIMPLY RIGHT CHECKING\tCHASE CREDIT CRD AUTOPAY\t\t-512.40\t\t',
  '11/14/2026\tXxxxxx\tUSD\tXxxxxx\tSIMPLY RIGHT CHECKING\tACME CORP PAYROLL\t\t3120.00\t\t',
  '11/18/2026\tXxxxxx\tUSD\tXxxxxx\tSIMPLY RIGHT CHECKING\tVENMO PAYMENT 1043882\t\t-25.00\t\t',
].join('\n')

const CHASE = [
  'Transaction Date,Post Date,Description,Category,Type,Amount,Memo',
  '11/12/2026,11/13/2026,AMAZON MKTPL*513FZ2UR0,Shopping,Sale,-26.20,gloves + pet spray + bathroom cleaner',
  '11/12/2026,11/13/2026,AMAZON MKTPL*5Q2W38YN1,Shopping,Sale,-14.83,faux nose ring',
  '11/20/2026,11/21/2026,"TST*BAWARCHI INDIAN - MA",Food & Drink,Sale,-62.40,',
  '11/21/2026,11/22/2026,DD *DOORDASH RISINGSUN,Food & Drink,Sale,-34.18,',
  '11/22/2026,11/22/2026,Payment Thank You-Mobile,,Payment,500.00,',
  '11/23/2026,11/24/2026,COFFEE CART,Food & Drink,Sale,-4.50,',
  '11/23/2026,11/24/2026,COFFEE CART,Food & Drink,Sale,-4.50,',
  '11/25/2026,11/26/2026,AMAZON MKTPL*RETURN,Shopping,Return,10.00,',
].join('\r\n')

const AMEX = ['Date,Description,Amount', "11/22/2026,TJ'S MAX #0412 PHILADELPHIA PA,48.97", '11/15/2026,PAYPAL *STEAM GAMES,19.99', '11/28/2026,AUTOPAY PAYMENT - THANK YOU,-300.00', '11/09/2026,WAWA 8113 PHILADELPHIA,41.06'].join('\n')

describe('reading files', () => {
  it('parses CSV and tab files, with quotes', () => {
    expect(parseCsv('a,"b, c","say ""hi"""\n1,2,3\n')).toEqual([
      ['a', 'b, c', 'say "hi"'],
      ['1', '2', '3'],
    ])
    expect(parseCsv('a\tb\n1\t2')).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ])
    expect(parseDate('11/2/26')).toBe('2026-11-02')
    expect(parseDate('2026-11-02')).toBe('2026-11-02')
    expect(parseDate('13/40/2026')).toBeNull()
    expect(parseAmount('$1,234.50')).toBe(1234.5)
    expect(parseAmount('(5.00)')).toBe(-5)
    expect(parseAmount('abc')).toBeNull()
    expect(cardDigits('Chase7731_Activity20261201.CSV')).toBe('7731')
  })

  it("reads the bank's file: skips the summary lines, money out is positive", () => {
    const st = readStatement(BANK, 'export.csv')
    expect(st.format).toBe('bank')
    expect(st.txs.map((t) => [t.account, t.date, t.raw, t.amount])).toEqual([
      ['Bank', '2026-11-12', 'TARGET CARD SRVC PAYMENT', 10],
      ['Bank', '2026-11-13', 'CHASE CREDIT CRD AUTOPAY', 512.4],
      ['Bank', '2026-11-14', 'ACME CORP PAYROLL', -3120],
      ['Bank', '2026-11-18', 'VENMO PAYMENT 1043882', 25],
    ])
    expect([st.from, st.to]).toEqual(['2026-11-12', '2026-11-18'])
  })

  it('reads Chase: memo kept, card payments skipped, two identical coffees kept apart', () => {
    const st = readStatement(CHASE, 'Chase7731.csv', 'Prime')
    expect(st.format).toBe('chase')
    expect(st.payments).toBe(1)
    expect(st.txs).toHaveLength(7)
    expect(st.txs[0]).toMatchObject({ account: 'Prime', amount: 26.2, memo: 'gloves + pet spray + bathroom cleaner', bankCategory: 'Shopping' })
    expect(st.txs.at(-1)!.amount).toBe(-10) // a return
    const coffees = st.txs.filter((t) => t.raw === 'COFFEE CART')
    expect(new Set(coffees.map((t) => t.id)).size).toBe(2)
    // The same file again gives the same ids, so nothing is added twice.
    expect(readStatement(CHASE, 'again.csv', 'Prime').txs.map((t) => t.id)).toEqual(st.txs.map((t) => t.id))
  })

  it('reads Amex: purchases are plus, autopay skipped', () => {
    const st = readStatement(AMEX, 'activity.csv')
    expect(st.format).toBe('amex')
    expect(st.payments).toBe(1)
    expect(st.txs.map((t) => t.amount)).toEqual([48.97, 19.99, 41.06])
  })

  it('says clearly when a file is not a statement', () => {
    expect(() => readStatement('name,age\nbo,3', 'people.csv')).toThrow(/couldn't find the columns/)
  })
})

describe('stores', () => {
  it('matches spellings, ignoring spaces, dots and apostrophes', () => {
    for (const raw of ['TJMAXX #123', 'TJ MAXX PHILA', 'T.J. MAXX', "TJ'S MAX #0412 PHILADELPHIA PA"]) expect(matchStore(raw, DEFAULT_STORES)?.name).toBe('TJMaxx')
    expect(matchStore('UBER *EATS PENDING', DEFAULT_STORES)?.name).toBe('UberEats')
    expect(matchStore('UBER *TRIP HELP.UBER.COM', DEFAULT_STORES)?.name).toBe('Uber')
    expect(matchStore("CHICK-FIL-A #0123", DEFAULT_STORES)?.name).toBe('ChickfilA')
    expect(hasAlias('CVS/PHARMACY #1234', 'CVS')).toBe(true)
    expect(hasAlias('ACVSX STORE', 'CVS')).toBe(false)
    expect(hasAlias('STORE 12A', '2A')).toBe(false)
  })
  it('finds the place behind an app', () => {
    expect(splitVia('DD *DOORDASH RISINGSUN')).toEqual({ via: 'DoorDash', rest: 'RISINGSUN', viaCategory: 'Food Delivery' })
    expect(splitVia('TST*BAWARCHI INDIAN - MA')).toMatchObject({ via: 'Toast', rest: 'BAWARCHI INDIAN - MA' })
    expect(splitVia('PAYPAL *STEAM GAMES')).toMatchObject({ via: 'PayPal', rest: 'STEAM GAMES' })
    expect(splitVia('DOORDASH*')).toMatchObject({ via: null, rest: 'DoorDash' })
    expect(cleanName('BAWARCHI INDIAN - MA')).toBe('Bawarchi Indian')
    expect(cleanName('WAWA 8113 PHILADELPHIA')).toBe('Wawa')
    expect(cleanName('STEAM GAMES')).toBe('Steam Games')
  })
})

describe('sorting', () => {
  const all = [...readStatement(BANK, 'b.csv').txs, ...readStatement(CHASE, 'c.csv', 'Prime').txs, ...readStatement(AMEX, 'a.csv').txs]
  const find = (raw: string) => all.find((t) => t.raw.startsWith(raw))!
  const sorted = (t: Tx) => sortTx(t, DEFAULT_STORES)

  it('sorts by bank rules, stores, apps and Chase’s guess', () => {
    const pick = (raw: string) => {
      const s = sorted(find(raw))
      return [s.store, s.via, s.category, s.how]
    }
    expect(pick('TARGET CARD')).toEqual(['Target card', null, 'Target', 'bank'])
    expect(pick('CHASE CREDIT')).toEqual(['Credit card payment', null, 'Credit Card Payment', 'bank'])
    expect(pick('ACME CORP PAYROLL')).toEqual(['Paycheck', null, 'Paycheck', 'bank'])
    expect(pick('VENMO')).toEqual(['Venmo', null, null, 'none'])
    expect(sorted(find('VENMO')).ask).toBe(true)
    expect(pick('AMAZON MKTPL*513')).toEqual(['Amazon', null, 'Shopping', 'store'])
    expect(pick('TST*')).toEqual(['Bawarchi Indian', 'Toast', 'Dining', 'app'])
    expect(pick('DD *')).toEqual(['Risingsun', 'DoorDash', 'Food Delivery', 'app'])
    expect(pick("TJ'S")).toEqual(['TJMaxx', null, 'Thrifting', 'store'])
    expect(pick('PAYPAL')).toEqual(['Steam Games', 'PayPal', null, 'none'])
    expect(pick('WAWA')).toEqual(['Wawa', null, null, 'none'])
    expect(pick('COFFEE CART')).toEqual(['Coffee Cart', null, 'Dining', 'chase'])
  })

  it('what you fix wins: store, category, personal, tags', () => {
    const t = { ...find("TJ'S"), fix: { category: 'Gifts', personal: true, tags: ['Sister'], note: 'sweater' } }
    expect(sorted(t)).toMatchObject({ store: 'TJMaxx', category: 'Gifts', personal: true, tags: ['Sister'], note: 'sweater', how: 'you' })
    const renamed = sortTx({ ...find('PAYPAL'), fix: { store: 'Steam' } }, [...DEFAULT_STORES, { name: 'Steam', aliases: ['STEAM GAMES'], category: 'Entertainment', ask: false, watch: false }])
    expect(renamed).toMatchObject({ store: 'Steam', via: 'PayPal', category: 'Entertainment', how: 'store' })
  })

  it('adds up family spending per category: no personal, no income or payments, unsorted as Other, refunds subtract', () => {
    const rows = all.map((t) => sortTx(t.raw.includes('5Q2W38YN1') ? { ...t, fix: { personal: true } } : t, DEFAULT_STORES))
    expect(familyTotals(rows, '2026-11')).toEqual({
      Target: 10,
      Other: 25 + 19.99 + 41.06, // Venmo, Steam, Wawa: not sorted yet
      Shopping: 26.2 - 10, // the return
      Dining: 62.4 + 4.5 + 4.5,
      'Food Delivery': 34.18,
      Thrifting: 48.97,
    })
    expect(totalsBy(rows.filter((r) => r.store === 'Amazon'), (r) => r.store)).toEqual([{ key: 'Amazon', amount: 31.03, count: 3 }])
  })

  it('tidies tags', () => {
    expect(parseTags('#mom, Sister  #MOM gift')).toEqual(['Mom', 'Sister', 'Gift'])
  })
})

describe('cards, fees, credits and split purchases', () => {
  const stores = DEFAULT_STORES
  const tx = (raw: string, amount: number, date = '2026-11-10', account = 'Reserve', fix?: Tx['fix']): Tx => ({ id: `${raw}|${date}|${amount}`, account, date, raw, memo: '', bankCategory: '', amount, file: 'x.csv', fix })

  it('reads the Mastercard file: Debit is spent, Credit is money back, payments skipped', () => {
    const file = [
      'Transaction Date\tPosted Date\tCard No.\tDescription\tCategory\tDebit\tCredit',
      '2026-11-03\t2026-11-04\t4821\tWEGMANS #93\tGrocery\t84.12\t',
      '2026-11-05\t2026-11-06\t4821\tCAPITAL ONE MOBILE PYMT\tPayment/Credit\t\t300.00',
      '2026-11-08\t2026-11-09\t4821\tWEGMANS #93\tPayment/Credit\t\t6.50',
    ].join('\n')
    const st = readStatement(file, 'transactions.csv')
    expect(st.format).toBe('mastercard')
    expect(st.payments).toBe(1)
    expect(st.txs.map((t) => [t.account, t.date, t.amount])).toEqual([
      ['Mastercard', '2026-11-03', 84.12],
      ['Mastercard', '2026-11-08', -6.5],
    ])
  })

  it('sorts fees and the Prime membership by built-in rules', () => {
    expect(sortTx(tx('ANNUAL MEMBERSHIP FEE', 550), stores)).toMatchObject({ category: 'Fees', how: 'rule', store: 'Annual Membership Fee' })
    expect(sortTx(tx('INTEREST CHARGE ON PURCHASES', 3.12), stores).category).toBe('Fees')
    expect(sortTx(tx('AMAZON PRIME*2M9S65NH3', 14.99, undefined, 'Prime'), stores)).toMatchObject({ store: 'Amazon Prime', category: 'Subscriptions' })
    expect(sortTx(tx('AMAZON MKTPL*513FZ2UR0', 26.2, undefined, 'Prime'), stores)).toMatchObject({ store: 'Amazon', category: 'Shopping' })
  })

  it('tidies odd names', () => {
    expect(cleanName('al.Nord*Product')).toBe('Al Nord Product')
    expect(cleanName('Offer:New York Magazine')).toBe('New York Magazine')
  })

  it('guesses which purchase a credit is for; card credits go in Credits', () => {
    const rows = sortAll(
      [
        tx('PELOTON* MEMBERSHIP', 44, '2026-12-12', 'Reserve', { category: 'Wellness' }),
        tx('PELOTON CREDIT $10/MONTH', -10, '2026-12-16'),
        tx('NEW YORK MAGAZINE', 6, '2026-11-25', 'Reserve', { category: 'Subscriptions' }),
        tx('Offer:New York Magazine', -6, '2026-11-27'),
        tx('TST*BAWARCHI INDIAN', 62.4, '2026-11-30'),
        tx('DINING CREDIT $300/YEAR', -62.4, '2026-12-04'),
        tx('SOMETHING ELSE', -5, '2026-12-04'),
        tx('PELOTON* MEMBERSHIP', 44, '2026-12-12', 'Amex'),
      ],
      stores,
    )
    const by = (raw: string) => rows.find((r) => r.raw === raw)!
    expect(by('PELOTON CREDIT $10/MONTH')).toMatchObject({ category: 'Credits', how: 'credit', credit: { for: by('PELOTON* MEMBERSHIP').id, guessed: true } })
    expect(by('Offer:New York Magazine')).toMatchObject({ category: 'Credits', credit: { for: by('NEW YORK MAGAZINE').id, guessed: true } })
    expect(by('DINING CREDIT $300/YEAR')).toMatchObject({ category: 'Credits', credit: { for: by('TST*BAWARCHI INDIAN').id } })
    // No word in common and no matching amount: left to you.
    expect(by('SOMETHING ELSE')).toMatchObject({ category: null, credit: { for: null, guessed: true } })
    expect(familyTotals(rows, '2026-12')).toEqual({ Wellness: 44, Credits: -72.4, Other: -5 + 44 })
    // Candidates are only on the same card, before the credit.
    expect(creditCandidates(by('PELOTON CREDIT $10/MONTH'), rows).map((c) => c.row.account)).toEqual(['Reserve', 'Reserve', 'Reserve'])
  })

  it('what you pick for a credit wins, including "not for a purchase"', () => {
    const buy = tx('PELOTON* MEMBERSHIP', 44, '2026-12-12', 'Reserve', { category: 'Wellness', personal: true })
    const rows = sortAll([buy, tx('PELOTON CREDIT', -10, '2026-12-16', 'Reserve', { creditFor: buy.id }), tx('PELOTON CREDIT', -10, '2026-12-17', 'Reserve', { creditFor: null, category: 'Other' })], stores)
    expect(rows[1]).toMatchObject({ category: 'Credits', personal: true, credit: { for: buy.id, guessed: false } })
    expect(rows[2]).toMatchObject({ category: 'Other', how: 'you' })
  })

  it('splits a purchase into items for totals; the rest stays in its category', () => {
    const rows = sortAll(
      [tx('AMAZON MKTPL*513FZ2UR0', 26.2, '2026-11-12', 'Prime', { splits: [{ item: 'trash bags', category: 'Household', amount: 11 }, { item: 'pet spray', category: 'Cats', amount: 9.2 }] })],
      stores,
    )
    const parts = partsOf(rows)
    expect(parts.map((p) => [p.category, p.amount, p.note])).toEqual([
      ['Household', 11, 'trash bags'],
      ['Cats', 9.2, 'pet spray'],
      ['Shopping', 6, ''],
    ])
    expect(familyTotals(parts, '2026-11')).toEqual({ Household: 11, Cats: 9.2, Shopping: 6 })
  })

  it('a purchase you wrote "return" on goes to Returns, and its refund cancels it out', () => {
    const buy: Tx = { ...tx('AMAZON MKTPL*0M94Y6MS3', 6.35, '2026-12-02', 'Prime'), memo: 'match sticker paper (return)' }
    const other = tx('AMAZON MKTPL*5Q2W38YN1', 6.35, '2026-12-03', 'Prime')
    const refund = tx('AMAZON MKTPL*0M94Y6MS3', -6.35, '2026-12-10', 'Prime')
    const rows = sortAll([buy, other, refund], stores)
    expect(rows[0]).toMatchObject({ category: 'Returns', how: 'rule' })
    expect(rows[2]).toMatchObject({ category: 'Returns', credit: { for: buy.id } })
    expect(familyTotals(rows, '2026-12')).toEqual({ Shopping: 6.35 })
  })

  it('a store refund (not a card credit) comes off the purchase’s own category', () => {
    const buy = tx('TJ MAXX #0412', 40, '2026-12-02', 'Amex')
    const rows = sortAll([buy, tx('TJ MAXX #0412', -15, '2026-12-09', 'Amex')], stores)
    expect(rows[1]).toMatchObject({ category: 'Thrifting', how: 'credit', credit: { for: buy.id } })
    expect(familyTotals(rows, '2026-12')).toEqual({ Thrifting: 25 })
  })
})

describe('money people owe you', () => {
  const stores = DEFAULT_STORES
  const tx = (raw: string, amount: number, date: string, account = 'Reserve', fix?: Tx['fix']): Tx => ({ id: `${raw}|${date}|${amount}`, account, date, raw, memo: '', bankCategory: '', amount, file: 'x.csv', fix })
  const tickets = tx('TICKETMASTER', 500, '2026-12-02', 'Reserve', { category: 'Owed to me', owed: { who: 'Sister', amount: 500 } })
  const dinner = tx('TST*BAWARCHI INDIAN', 400, '2026-12-03', 'Reserve', { owed: { who: 'sister', amount: 400 } })

  it('splits a payment oldest first and keeps what is still owed', () => {
    const zelle = tx('ZELLE FROM SISTER', -700, '2026-12-07', 'Bank')
    const before = sortAll([tickets, dinner, zelle], stores)
    const items = splitPayment(before, 'Sister', 700, zelle.id)
    expect(items).toEqual([
      { for: tickets.id, amount: 500 },
      { for: dinner.id, amount: 200 },
    ])
    const rows = sortAll([tickets, dinner, { ...zelle, fix: { category: 'Paid back', repays: { who: 'Sister', items } } }], stores)
    const [sis] = people(rows)
    expect(sis).toMatchObject({ who: 'Sister', owed: 900, paid: 700, left: 200, unapplied: 0 })
    expect(sis.debts.map((d) => [d.state, d.left, d.payments.map((p) => `${p.date} ${p.amount}`)])).toEqual([
      ['paid', 0, ['2026-12-07 500']],
      ['partly', 200, ['2026-12-07 200']],
    ])
    // The next payment goes to what's left; anything extra is shown as not put towards anything.
    expect(splitPayment(rows, 'SISTER', 250)).toEqual([{ for: dinner.id, amount: 200 }])
  })

  it('cash noted by hand counts, and what they owe is not your spending', () => {
    const rows = sortAll([tickets, { ...dinner, fix: { owed: { who: 'Sister', amount: 200, paid: [{ date: '2026-12-20', amount: 200, note: 'cash' }] } } }], stores)
    expect(people(rows)[0]).toMatchObject({ owed: 700, paid: 200, left: 500 })
    // Dinner: $200 owed by Sister, the other $200 is Dining. Tickets: all owed.
    expect(familyTotals(partsOf(rows), '2026-12')).toEqual({ Dining: 200 })
  })
})

describe('Venmo', () => {
  // Made up, in the shape of Venmo's monthly statement CSV.
  const VENMO = [
    'Account Statement - (@someone) ,,,,,,,,,,,,,,,,,,,,,',
    'Account Activity,,,,,,,,,,,,,,,,,,,,,',
    ',ID,Datetime,Type,Status,Note,From,To,Amount (total),Amount (tip),Amount (tax),Amount (fee),Tax Rate,Tax Exempt,Funding Source,Destination,Beginning Balance,Ending Balance,Statement Period Venmo Fees,Terminal Location,Year to Date Venmo Fees,Disclaimer',
    ',,,,,,,,,,,,,,,,$0.00,,,,,',
    ',a1,2026-02-06T17:22:47,Payment,Complete,moving help,Me,Jake,- $170.00,,0,,0,,Checking *1111,,,,,Venmo,,',
    ',a2,2026-02-10T09:00:00,Payment,Complete,dinner 🍜,Sister,Me,+ $45.50,,0,,0,,,Venmo balance,,,,Venmo,,',
    ',a3,2026-02-12T09:00:00,Charge,Complete,utilities,Roommate,Me,- $60.00,,0,,0,,Venmo balance,,,,,Venmo,,',
    ',a4,2026-02-14T09:00:00,Payment,Cancelled,oops,Me,Jake,- $5.00,,0,,0,,,,,,,Venmo,,',
    ',a5,2026-02-25T15:58:15,Standard Transfer,Issued,,,,"- $1,000.00",,,,,,,Checking *1111,,,,Venmo,,',
    ',,,,,,,,,,,,,,,,,$0.00,$0.00,,$0.00,"In case of errors or questions about your',
    '        electronic transfers:',
    '        - Telephone us"',
  ].join('\n')

  it('reads payments with their notes, skips cancelled ones, keeps transfers to the bank', () => {
    const st = readStatement(VENMO, 'VenmoStatement_February_2026.csv')
    expect(st.format).toBe('venmo')
    expect(st.txs.map((t) => [t.id, t.date, t.raw, t.memo, t.amount])).toEqual([
      ['Venmo|a1', '2026-02-06', 'VENMO TO JAKE', 'moving help', 170],
      ['Venmo|a2', '2026-02-10', 'VENMO FROM SISTER', 'dinner 🍜', -45.5],
      ['Venmo|a3', '2026-02-12', 'VENMO TO ROOMMATE', 'utilities', 60],
      ['Venmo|a5', '2026-02-25', 'VENMO TRANSFER TO BANK', '', 1000],
    ])
  })

  it('reads where the money came from or went', () => {
    const st = readStatement(VENMO, 'v.csv')
    expect(st.txs.map((t) => t.source)).toEqual(['Checking *1111', 'Venmo balance', 'Venmo balance', 'Checking *1111'])
  })

  const bank = (raw: string, amount: number, date: string): Tx => ({ id: raw + date, account: 'Bank', date, raw, memo: '', bankCategory: '', amount, file: 'b.csv' })
  const v = (id: string, date: string, raw: string, amount: number, memo = '', source = 'Venmo balance'): Tx => ({ id, account: 'Venmo', date, raw, memo, bankCategory: '', amount, file: 'v.csv', source })

  it('writes who and what for on the bank’s Venmo lines, and adds up a cash-out from what came in', () => {
    const txs = [
      v('t0', '2026-12-01', 'VENMO TRANSFER TO BANK', 40, '', 'Checking'),
      v('old', '2026-11-28', 'VENMO FROM ROOMMATE', -40, 'wifi'),
      v('f', '2026-12-09', 'VENMO FROM FRIEND', -700),
      v('s', '2026-12-10', 'VENMO FROM SISTER', -300, 'tickets'),
      v('t1', '2026-12-10', 'VENMO TRANSFER TO BANK', 1000, '', 'Checking *1111'),
      v('j', '2026-12-04', 'VENMO TO JAKE', 170, 'moving', 'Checking *1111'),
      bank('VENMO PAYMENT 1043882', 170, '2026-12-05'),
      bank('VENMO CASHOUT', -1000, '2026-12-12'),
      bank('VENMO PAYMENT 99', 25, '2026-12-20'),
    ]
    const notes = venmoNotes(txs)
    expect(notes.get('VENMO PAYMENT 10438822026-12-05')).toBe('Venmo to Jake: moving')
    expect(notes.get('VENMO CASHOUT2026-12-12')).toBe('Venmo $1,000.00: Dec 10 Sister $300.00 “tickets” · Dec 9 Friend $700.00')
    // Nothing on Venmo matches it.
    expect(notes.has('VENMO PAYMENT 992026-12-20')).toBe(false)
  })

  it('says when a cash-out doesn’t add up, counting what was paid from the balance', () => {
    const notes = venmoNotes([
      v('a', '2026-12-08', 'VENMO FROM SISTER', -300, 'tickets'),
      v('b', '2026-12-09', 'VENMO TO JAKE', 50, 'pizza'),
      v('t', '2026-12-10', 'VENMO TRANSFER TO BANK', 200, '', 'Checking'),
      bank('VENMO CASHOUT', -200, '2026-12-11'),
    ])
    expect(notes.get('VENMO CASHOUT2026-12-11')).toBe('Venmo $200.00: Dec 9 Jake −$50.00 “pizza” · Dec 8 Sister $300.00 “tickets” (adds up to $250.00)')
  })

  it('counts each payment once: the bank line, or the Venmo line if it never reached the bank', () => {
    const rows = sortAll(readStatement(VENMO, 'v.csv').txs, DEFAULT_STORES)
    const by = (raw: string) => rows.find((r) => r.raw === raw)!
    // Paid from checking: the bank's line counts.
    expect(by('VENMO TO JAKE')).toMatchObject({ store: 'Jake', via: 'Venmo', category: 'Skip', how: 'venmo', memo: 'moving help' })
    // Money in: counted when it reaches the bank.
    expect(by('VENMO FROM SISTER')).toMatchObject({ store: 'Sister', category: 'Skip', how: 'venmo' })
    // Paid from the Venmo balance: only on Venmo, so it's sorted here.
    expect(by('VENMO TO ROOMMATE')).toMatchObject({ store: 'Roommate', category: null, ask: true })
    expect(by('VENMO TRANSFER TO BANK')).toMatchObject({ category: 'Skip', how: 'rule' })
  })

})

describe('returns and paying card statements', () => {
  const stores = DEFAULT_STORES
  const tx = (raw: string, amount: number, date: string, account = 'Prime', fix?: Tx['fix']): Tx => ({ id: `${raw}|${date}|${amount}`, account, date, raw, memo: '', bankCategory: '', amount, file: 'x.csv', fix })

  it('tracks an item being returned until its refund comes back', () => {
    const order = tx('AMAZON MKTPL*0M94Y6MS3', 60, '2026-12-02', 'Prime', {
      splits: [
        { item: 'phone case', category: 'Shopping', amount: 20, returning: true },
        { item: 'trash bags', category: 'Household', amount: 11 },
      ],
    })
    const before = sortAll([order], stores)
    expect(returnOf(before[0])).toBe(20)
    // The case isn't spending while it's going back.
    expect(familyTotals(partsOf(before), '2026-12')).toEqual({ Household: 11, Shopping: 29 })
    expect(returns(before)[0]).toMatchObject({ items: ['phone case'], amount: 20, refunded: 0, left: 20, state: 'pending' })

    const rows = sortAll([order, tx('AMAZON MKTPL*0M94Y6MS3', -20, '2026-12-12')], stores)
    expect(rows[1]).toMatchObject({ category: 'Returns', credit: { for: order.id } })
    expect(returns(rows)[0]).toMatchObject({ refunded: 20, left: 0, state: 'paid' })
    expect(familyTotals(partsOf(rows), '2026-12')).toEqual({ Household: 11, Shopping: 29 })
  })

  it('a part returned without items, and money back noted by hand', () => {
    const rows = sortAll([tx('TJ MAXX #0412', 80, '2026-12-02', 'Amex', { returning: { amount: 30, refunded: [{ date: '2026-12-15', amount: 30, note: 'store credit' }] } })], stores)
    expect(familyTotals(partsOf(rows), '2026-12')).toEqual({ Thrifting: 50 })
    expect(returns(rows)[0]).toMatchObject({ amount: 30, left: 0, state: 'paid', refunds: [{ how: 'store credit' }] })
  })

  it('works out statement dates from the closing day', () => {
    expect(cycleEnding(22, '2026-12')).toEqual({ from: '2026-11-23', to: '2026-12-22' })
    expect(cycleEnding(9, '2026-12')).toEqual({ from: '2026-11-10', to: '2026-12-09' })
    expect(cycleEnding(31, '2027-02')).toEqual({ from: '2027-02-01', to: '2027-02-28' })
    expect(cycleEnding(5, '2027-01')).toEqual({ from: '2026-12-06', to: '2027-01-05' })
    const cycles = recentCycles(22, '2026-12-31', 2)
    expect(cycles).toEqual([
      { from: '2026-12-23', to: '2027-01-22', open: true },
      { from: '2026-11-23', to: '2026-12-22', open: false },
      { from: '2026-10-23', to: '2026-11-22', open: false },
    ])
    expect(recentCycles(22, '2026-12-22', 0)[0]).toEqual({ from: '2026-11-23', to: '2026-12-22', open: true })
  })

  it('splits a statement into what to pay from the joint account and from your own', () => {
    const rows = partsOf(
      sortAll(
        [
          tx('GIANT FOOD 6012', 200, '2026-11-25'),
          tx('AMAZON MKTPL*1', 60, '2026-12-01', 'Prime', { splits: [{ item: 'socks', category: 'Shopping', amount: 25 }] }),
          tx('SEPHORA #1', 25, '2026-12-03', 'Prime', { personal: true }),
          tx('TICKETMASTER', 40, '2026-12-05', 'Prime', { category: 'Owed to me', owed: { who: 'Sister', amount: 40 } }),
          tx('MYSTERY SHOP', 15, '2026-12-20'),
          tx('PRIME CREDIT', -10, '2026-12-21', 'Prime', { creditFor: null, category: 'Credits' }),
          tx('GIANT FOOD 6012', 99, '2026-12-23'), // next statement
          tx('GIANT FOOD 6012', 99, '2026-12-10', 'Reserve'), // another card
        ].map((t) => (t.raw === 'AMAZON MKTPL*1' ? { ...t, fix: { ...t.fix, splits: [{ item: 'socks', category: 'Shopping', amount: 25 }] } } : t)),
        stores,
      ).map((r) => (r.raw === 'AMAZON MKTPL*1' ? { ...r, personal: false } : r)),
    )
    const b = breakdown(rows, 'Prime', '2026-11-23', '2026-12-22')
    expect(b).toEqual({ total: 330, family: 250, personal: 25, owed: 40, returns: 0, unsorted: 15, unsortedCount: 1, other: 0 })
    expect(b.family + b.personal + b.owed + b.returns + b.unsorted + b.other).toBe(b.total)
  })
})
