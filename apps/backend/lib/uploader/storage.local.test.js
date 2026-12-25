import fs from 'fs'
import os from 'os'
import path from 'path'
import { PassThrough } from 'stream'
import { createS3StorageStream, writeStringToS3, deleteFromS3 } from './storage'

describe('Uploader.storage local driver', () => {
  let tmpDir
  const previous = {}

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hylo-uploads-'))
    ;['STORAGE_DRIVER', 'LOCAL_UPLOAD_DIR', 'LOCAL_UPLOAD_PUBLIC_URL', 'UPLOADER_PATH_PREFIX', 'AWS_S3_CONTENT_URL'].forEach(key => {
      previous[key] = process.env[key]
    })
    process.env.STORAGE_DRIVER = 'local'
    process.env.LOCAL_UPLOAD_DIR = tmpDir
    process.env.LOCAL_UPLOAD_PUBLIC_URL = 'http://localhost:3000/uploads'
    process.env.UPLOADER_PATH_PREFIX = 'evo-uploads'
  })

  afterEach(() => {
    Object.keys(previous).forEach(key => {
      if (previous[key] === undefined) delete process.env[key]
      else process.env[key] = previous[key]
    })
    fs.rmSync(tmpDir, { recursive: true, force: true })
  })

  it('writes an upload to disk and returns a public URL', done => {
    const stream = createS3StorageStream('post', 'new', { userId: 7, filename: 'photo.png', fileType: { mime: 'image/png', ext: 'png' } })
    stream.on('finish', () => {
      expect(stream.url).to.match(/^http:\/\/localhost:3000\/uploads\/evo-uploads\/user\/7\/post\/new\/photo_/)
      const relative = stream.url.replace('http://localhost:3000/uploads/', '')
      expect(fs.existsSync(path.join(tmpDir, relative))).to.equal(true)
      done()
    })
    stream.on('error', done)
    const input = new PassThrough()
    input.pipe(stream)
    input.end(Buffer.from('png-bytes'))
  })

  it('writes and deletes a string object', async () => {
    const result = await writeStringToS3('BEGIN:VCALENDAR', 'calendars/demo.ics')
    expect(result.url).to.equal('http://localhost:3000/uploads/calendars/demo.ics')
    expect(fs.readFileSync(path.join(tmpDir, 'calendars/demo.ics'), 'utf8')).to.equal('BEGIN:VCALENDAR')
    await deleteFromS3('calendars/demo.ics')
    expect(fs.existsSync(path.join(tmpDir, 'calendars/demo.ics'))).to.equal(false)
  })
})
