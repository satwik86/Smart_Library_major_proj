const Book = require('../models/Book');
const UserInteraction = require('../models/UserInteraction');

// @desc    Get book dataset for ML training
// @route   GET /api/internal/dataset/books
// @access  Public (Internal, could secure by token)
const getBooksDataset = async (req, res) => {
  try {
    const books = await Book.find().lean();
    
    // Map to ML format
    const formattedBooks = books.map(book => ({
      id: book._id.toString(),
      title: book.title,
      authors: book.authors,
      categories: book.categories,
      description: book.description
    }));

    res.json(formattedBooks);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get interactions dataset for ML training
// @route   GET /api/internal/dataset/interactions
// @access  Public (Internal)
const getInteractionsDataset = async (req, res) => {
  try {
    const interactions = await UserInteraction.find().lean();
    
    // Explicit weight mappings according to spec:
    // VIEWED=1, WISHLIST=2, READING=3, COMPLETED=4, RATED (4-5 stars)=5
    const WEIGHT_MAP = {
      VIEWED: 1,
      VIEW: 1,
      WISHLIST: 2,
      READING: 3,
      COMPLETED: 4,
      BORROW: 3,
      RATE: 5
    };

    // Map to ML format
    const formattedInteractions = interactions.map(interaction => {
      let weight = WEIGHT_MAP[interaction.interactionType] || interaction.weight || 1;
      if (interaction.interactionType === 'RATE') {
        const r = interaction.rating || 5;
        weight = r >= 4 ? 5 : Math.max(1, Math.round((r / 5) * 5));
      }

      return {
        userId: interaction.user.toString(),
        bookId: interaction.book.toString(),
        interactionType: interaction.interactionType === 'VIEW' ? 'VIEWED' : interaction.interactionType,
        weight,
        rating: interaction.rating || null
      };
    });

    res.json(formattedInteractions);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get real-time interactions for a single user (for TF-IDF blending)
// @route   GET /api/internal/dataset/user-interactions/:userId
// @access  Public (Internal)
const getUserInteractionsDataset = async (req, res) => {
  try {
    const { userId } = req.params;
    const interactions = await UserInteraction.find({ user: userId }).lean();

    const WEIGHT_MAP = { VIEWED: 1, VIEW: 1, WISHLIST: 2, READING: 3, COMPLETED: 4, BORROW: 3, RATE: 5 };

    const formatted = interactions.map(ix => {
      let weight = WEIGHT_MAP[ix.interactionType] || ix.weight || 1;
      if (ix.interactionType === 'RATE') {
        const r = ix.rating || 5;
        weight = r >= 4 ? 5 : Math.max(1, Math.round((r / 5) * 5));
      }
      return {
        userId: ix.user.toString(),
        bookId: ix.book.toString(),
        interactionType: ix.interactionType === 'VIEW' ? 'VIEWED' : ix.interactionType,
        weight,
        rating: ix.rating || null
      };
    });

    res.json(formatted);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  getBooksDataset,
  getInteractionsDataset,
  getUserInteractionsDataset
};
