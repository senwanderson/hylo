import { renderSmtpTemplate } from './smtpMailer'

describe('smtpMailer.renderSmtpTemplate', () => {
  it('renders the verification email with the code and link', () => {
    const rendered = renderSmtpTemplate({
      email_id: 'tem_h99yGHv9MXTpMrPSDVTjQFyB',
      email_data: { code: '123456', verify_url: 'http://localhost:3000/verify' }
    })
    expect(rendered.subject).to.equal('Confirm your email')
    expect(rendered.text).to.contain('123456')
    expect(rendered.html).to.contain('http://localhost:3000/verify')
  })

  it('renders a generic notification from post data', () => {
    const rendered = renderSmtpTemplate({
      email_id: 'tem_unknown',
      email_data: { post: { name: 'Garden day', url: 'http://localhost:3000/post/1' } }
    })
    expect(rendered.text).to.contain('Garden day')
    expect(rendered.html).to.contain('http://localhost:3000/post/1')
  })
})
