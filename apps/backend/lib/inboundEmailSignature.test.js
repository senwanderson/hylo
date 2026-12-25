import { isValidInboundEmailSignature } from './inboundEmailSignature'

describe('inboundEmailSignature', () => {
  const previous = {}

  beforeEach(() => {
    previous.INBOUND_EMAIL_WEBHOOK_SECRET = process.env.INBOUND_EMAIL_WEBHOOK_SECRET
    previous.SENDGRID_INBOUND_PARSE_PUBLIC_KEY = process.env.SENDGRID_INBOUND_PARSE_PUBLIC_KEY
  })

  afterEach(() => {
    if (previous.INBOUND_EMAIL_WEBHOOK_SECRET === undefined) delete process.env.INBOUND_EMAIL_WEBHOOK_SECRET
    else process.env.INBOUND_EMAIL_WEBHOOK_SECRET = previous.INBOUND_EMAIL_WEBHOOK_SECRET
    if (previous.SENDGRID_INBOUND_PARSE_PUBLIC_KEY === undefined) delete process.env.SENDGRID_INBOUND_PARSE_PUBLIC_KEY
    else process.env.SENDGRID_INBOUND_PARSE_PUBLIC_KEY = previous.SENDGRID_INBOUND_PARSE_PUBLIC_KEY
  })

  it('accepts a matching generic webhook secret', () => {
    process.env.INBOUND_EMAIL_WEBHOOK_SECRET = 'test-secret'
    expect(isValidInboundEmailSignature({ 'x-inbound-email-secret': 'test-secret' }, Buffer.from(''))).to.equal(true)
    expect(isValidInboundEmailSignature({ authorization: 'Bearer test-secret' }, Buffer.from(''))).to.equal(true)
  })

  it('rejects a wrong generic webhook secret', () => {
    process.env.INBOUND_EMAIL_WEBHOOK_SECRET = 'test-secret'
    expect(isValidInboundEmailSignature({ 'x-inbound-email-secret': 'nope' }, Buffer.from(''))).to.equal(false)
  })
})
