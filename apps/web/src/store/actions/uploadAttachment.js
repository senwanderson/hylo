import { UPLOAD_ATTACHMENT } from 'store/constants'

export default function uploadAttachment (type, id, attachment) {
  const { url, filename, attachmentType, file } = attachment

  if (!url && !file) return {}

  return {
    type: UPLOAD_ATTACHMENT,
    payload: {
      api: {
        method: 'post',
        path: '/noo/upload',
        params: file
          ? { type, id, filename: filename || file.name, file }
          : {
              type,
              id,
              url,
              filename
            }
      }
    },
    meta: {
      type,
      id,
      attachmentType
    }
  }
}
