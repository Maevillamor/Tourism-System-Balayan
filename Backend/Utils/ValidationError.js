class ValidationError extends Error {
    constructor(statusCode, message, errors) {
        super(message);
        this.name = "ValidationError";
        this.statusCode = statusCode || 500;
        this.errors = errors;
    }
}

export default ValidationError;
