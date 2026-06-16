import mongoose from 'mongoose';

let isConnected = false;

/**
 * Connect to MongoDB using Mongoose
 * @returns {Promise<void>}
 */
export async function connectMongoDB() {
    if (isConnected) {
        console.log('MongoDB: Using existing connection');
        return;
    }

    try {
        const mongoUrl = process.env.MONGO_URL;

        if (!mongoUrl) {
            throw new Error('MONGO_URL is not defined in environment variables');
        }

        // Connect to MongoDB
        await mongoose.connect(mongoUrl, {
            // Options for mongoose 6.x and above
            serverSelectionTimeoutMS: 5000,
            socketTimeoutMS: 45000,
        });

        isConnected = true;
        console.log(' MongoDB connected successfully');

        // Handle connection events
        mongoose.connection.on('error', (err) => {
            console.error('MongoDB connection error:', err);
            isConnected = false;
        });

        mongoose.connection.on('disconnected', () => {
            console.warn('MongoDB disconnected');
            isConnected = false;
        });

    } catch (error) {
        console.error(' MongoDB connection failed:', error.message);
        throw error;
    }
}


export async function disconnectMongoDB() {
    if (!isConnected) {
        return;
    }

    try {
        await mongoose.disconnect();
        isConnected = false;
        console.log('MongoDB disconnected');
    } catch (error) {
        console.error('Error disconnecting from MongoDB:', error.message);
        throw error;
    }
}

/**
 * Get the mongoose connection instance
 * @returns {mongoose.Connection}
 */
export function getMongoConnection() {
    return mongoose.connection;
}

export default mongoose;
