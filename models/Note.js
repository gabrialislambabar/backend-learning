const mongoose = require('mongoose')

const counterSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    seq: { type: Number, default: 499 },
  },
  {
    collection: 'counters',
    versionKey: false,
  }
)

const Counter =
  mongoose.models.Counter || mongoose.model('Counter', counterSchema)

const noteSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      ref: 'User',
    },
    title: {
      type: String,
      required: true,
    },
    text: {
      type: String,
      required: true,
    },
    completed: {
      type: Boolean,
      default: false,
    },
    ticket: {
      type: Number,
    },
  },
  {
    timestamps: true,
  }
)

noteSchema.pre('save', async function () {
  if (!this.isNew || this.ticket != null) return

  try {
    await Counter.updateOne(
      { _id: 'ticketNums' },
      { $setOnInsert: { _id: 'ticketNums', seq: 499 } },
      { upsert: true }
    )
  } catch (err) {
    if (err.code !== 11000) throw err
  }

  const counter = await Counter.findByIdAndUpdate(
    'ticketNums',
    { $inc: { seq: 1 } },
    { returnDocument: 'after' }
  )

  this.ticket = counter.seq
})

module.exports = mongoose.model('Note', noteSchema)
