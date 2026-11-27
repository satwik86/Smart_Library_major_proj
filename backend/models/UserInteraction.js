const mongoose = require('mongoose');

const interactionSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  book: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Book',
    required: true
  },
  interactionType: {
    type: String,
    enum: ['VIEWED', 'WISHLIST', 'READING', 'COMPLETED', 'RATE', 'VIEW'],
    required: true
  },
  weight: {
    type: Number,
    required: true,
    default: 1
  },
  rating: {
    type: Number, // Only populated if interactionType is RATE (e.g. 1-5)
    min: 1,
    max: 5
  }
}, { timestamps: true });

// Avoid duplicate simple interactions like WISHLIST (user can't wishlist twice). 
// But a user CAN VIEW a book multiple times.
interactionSchema.index({ user: 1, book: 1, interactionType: 1 }, { unique: false });

const UserInteraction = mongoose.model('UserInteraction', interactionSchema);
module.exports = UserInteraction;
