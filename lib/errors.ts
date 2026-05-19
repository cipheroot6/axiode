/**
 * Centralized error hierarchy for DevPulse.
 *
 * Every error the application throws should extend AppError.
 * This ensures consistent error handling, logging, and user-facing messages.
 */

export class AppError extends Error {
  public readonly code: string
  public readonly statusCode: number

  constructor(
    message: string,
    code: string = "INTERNAL_ERROR",
    statusCode: number = 500,
  ) {
    super(message)
    this.name = "AppError"
    this.code = code
    this.statusCode = statusCode
  }
}

export class AuthError extends AppError {
  constructor(message = "Unauthorized") {
    super(message, "UNAUTHORIZED", 401)
    this.name = "AuthError"
  }
}

export class NotFoundError extends AppError {
  constructor(message = "Resource not found") {
    super(message, "NOT_FOUND", 404)
    this.name = "NotFoundError"
  }
}

export class ValidationError extends AppError {
  constructor(message = "Invalid input") {
    super(message, "VALIDATION_ERROR", 400)
    this.name = "ValidationError"
  }
}

export class RateLimitError extends AppError {
  constructor(message = "Too many requests") {
    super(message, "RATE_LIMIT", 429)
    this.name = "RateLimitError"
  }
}

export class ConflictError extends AppError {
  constructor(message = "Resource already exists") {
    super(message, "CONFLICT", 409)
    this.name = "ConflictError"
  }
}

export class ForbiddenError extends AppError {
  constructor(message = "Forbidden") {
    super(message, "FORBIDDEN", 403)
    this.name = "ForbiddenError"
  }
}

export class DatabaseError extends AppError {
  constructor(message = "Database operation failed") {
    super(message, "DATABASE_ERROR", 500)
    this.name = "DatabaseError"
  }
}

