/**
 * Schema plugin: makes API output look like the Phase 4 records.
 * `_id` becomes `id` (a string), `__v` is dropped, and any path listed in `hide` is removed.
 *
 *   userSchema.plugin(toJSON, { hide: ['passwordHash'] })
 */
export function toJSON(schema, { hide = [] } = {}) {
  schema.set('toJSON', {
    virtuals: true,
    versionKey: false,
    transform(doc, ret) {
      ret.id = String(ret._id)
      delete ret._id
      for (const path of hide) delete ret[path]
      return ret
    },
  })
}
