export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'FoodBridge API',
    version: '1.0.0',
    description:
      'Surplus food rescue API connecting verified restaurants with nearby NGOs using PostgreSQL + PostGIS, atomic claim transactions, and Socket.IO.',
  },
  servers: [{ url: '/api', description: 'API Base Path' }],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
    schemas: {
      ErrorResponse: {
        type: 'object',
        properties: {
          error: {
            type: 'object',
            properties: {
              code: { type: 'string' },
              message: { type: 'string' },
              details: { type: 'array', items: { type: 'object' } },
            },
          },
        },
      },
      RegisterRequest: {
        type: 'object',
        required: [
          'email',
          'password',
          'role',
          'organizationName',
          'contactName',
          'address',
          'latitude',
          'longitude',
        ],
        properties: {
          email: { type: 'string', format: 'email' },
          password: { type: 'string', minLength: 8 },
          role: { type: 'string', enum: ['RESTAURANT', 'NGO'] },
          organizationName: { type: 'string' },
          contactName: { type: 'string' },
          phone: { type: 'string' },
          address: { type: 'string' },
          latitude: { type: 'number', minimum: -90, maximum: 90 },
          longitude: { type: 'number', minimum: -180, maximum: 180 },
          notificationRadiusKm: { type: 'number', minimum: 1, maximum: 50, default: 10 },
        },
      },
      LoginRequest: {
        type: 'object',
        required: ['email', 'password'],
        properties: {
          email: { type: 'string', format: 'email' },
          password: { type: 'string' },
        },
      },
      Listing: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          restaurantId: { type: 'string', format: 'uuid' },
          restaurantName: { type: 'string' },
          claimedById: { type: 'string', format: 'uuid', nullable: true },
          claimedByName: { type: 'string', nullable: true },
          title: { type: 'string' },
          description: { type: 'string', nullable: true },
          foodType: {
            type: 'string',
            enum: ['COOKED_MEALS', 'PRODUCE', 'BAKERY', 'DAIRY', 'PACKAGED', 'BEVERAGES', 'OTHER'],
          },
          quantityKg: { type: 'number' },
          estimatedMeals: { type: 'integer' },
          photoUrl: { type: 'string', nullable: true },
          pickupAddress: { type: 'string' },
          latitude: { type: 'number' },
          longitude: { type: 'number' },
          pickupDeadline: { type: 'string', format: 'date-time' },
          status: { type: 'string', enum: ['AVAILABLE', 'CLAIMED', 'PICKED_UP', 'EXPIRED'] },
          distanceKm: { type: 'number' },
          minutesRemaining: { type: 'integer' },
          matchScore: { type: 'integer' },
        },
      },
    },
  },
  paths: {
    '/health': {
      get: {
        tags: ['Public'],
        summary: 'Database and PostGIS health check',
        responses: { '200': { description: 'Service is healthy' } },
      },
    },
    '/impact/public': {
      get: {
        tags: ['Public'],
        summary: 'Public aggregate rescue counters',
        responses: { '200': { description: 'Meals rescued, kg saved, active partners' } },
      },
    },
    '/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Register a restaurant or NGO account (starts PENDING verification)',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/RegisterRequest' } } },
        },
        responses: {
          '201': { description: 'Account created, access token returned, refresh cookie set' },
          '409': { description: 'Email already registered' },
        },
      },
    },
    '/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Authenticate and receive access token + HttpOnly refresh cookie',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/LoginRequest' } } },
        },
        responses: {
          '200': { description: 'Login successful' },
          '401': { description: 'Invalid credentials' },
        },
      },
    },
    '/auth/refresh': {
      post: {
        tags: ['Auth'],
        summary: 'Rotate refresh cookie and issue a new access token',
        responses: { '200': { description: 'Rotated session' }, '401': { description: 'Invalid token' } },
      },
    },
    '/auth/logout': {
      post: {
        tags: ['Auth'],
        summary: 'Revoke current refresh token and clear cookie',
        responses: { '204': { description: 'Logged out' } },
      },
    },
    '/auth/me': {
      get: {
        tags: ['Auth'],
        security: [{ bearerAuth: [] }],
        summary: 'Get authenticated user profile',
        responses: { '200': { description: 'Current user DTO' } },
      },
      patch: {
        tags: ['Auth'],
        security: [{ bearerAuth: [] }],
        summary: 'Update organization profile, location, or alert radius',
        responses: { '200': { description: 'Updated profile' } },
      },
    },
    '/listings/nearby': {
      get: {
        tags: ['Listings'],
        security: [{ bearerAuth: [] }],
        summary: 'PostGIS radius search ranked by proximity (60%) and urgency (40%)',
        parameters: [
          { name: 'lat', in: 'query', schema: { type: 'number' } },
          { name: 'lng', in: 'query', schema: { type: 'number' } },
          { name: 'radiusKm', in: 'query', schema: { type: 'number', maximum: 50 } },
          { name: 'foodType', in: 'query', schema: { type: 'string' } },
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 20 } },
        ],
        responses: { '200': { description: 'Ranked listings + pagination' } },
      },
    },
    '/listings/mine': {
      get: {
        tags: ['Listings'],
        security: [{ bearerAuth: [] }],
        summary: 'Restaurant posted listings or NGO claimed listings',
        responses: { '200': { description: 'Listings owned or claimed by user' } },
      },
    },
    '/listings': {
      post: {
        tags: ['Listings'],
        security: [{ bearerAuth: [] }],
        summary: 'Create a surplus food listing (verified RESTAURANT only)',
        responses: {
          '201': { description: 'Listing created and nearby NGOs notified' },
          '403': { description: 'Unverified or wrong role' },
        },
      },
    },
    '/listings/{id}/claim': {
      post: {
        tags: ['Listings'],
        security: [{ bearerAuth: [] }],
        summary: 'Atomically claim an available listing (concurrency-safe)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: {
          '200': { description: 'Successfully claimed' },
          '409': { description: 'Already claimed by another NGO' },
          '410': { description: 'Listing expired' },
        },
      },
    },
    '/listings/{id}/pickup': {
      post: {
        tags: ['Listings'],
        security: [{ bearerAuth: [] }],
        summary: 'Mark a claimed listing as picked up (claiming NGO only)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: {
          '200': { description: 'Marked picked up' },
          '403': { description: 'Different NGO' },
          '410': { description: 'Pickup window expired' },
        },
      },
    },
    '/listings/{id}': {
      get: {
        tags: ['Listings'],
        security: [{ bearerAuth: [] }],
        summary: 'Get listing detail',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: { '200': { description: 'Listing detail' } },
      },
      delete: {
        tags: ['Listings'],
        security: [{ bearerAuth: [] }],
        summary: 'Delete an unclaimed AVAILABLE listing (owning restaurant only)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: { '204': { description: 'Deleted' }, '409': { description: 'Already claimed' } },
      },
    },
    '/notifications': {
      get: {
        tags: ['Notifications'],
        security: [{ bearerAuth: [] }],
        summary: 'Get paginated notifications and unread count',
        responses: { '200': { description: 'Notifications response' } },
      },
    },
    '/notifications/read-all': {
      patch: {
        tags: ['Notifications'],
        security: [{ bearerAuth: [] }],
        summary: 'Mark all notifications read',
        responses: { '204': { description: 'Updated' } },
      },
    },
    '/notifications/{id}/read': {
      patch: {
        tags: ['Notifications'],
        security: [{ bearerAuth: [] }],
        summary: 'Mark a single notification read',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: { '204': { description: 'Updated' } },
      },
    },
    '/admin/users': {
      get: {
        tags: ['Admin'],
        security: [{ bearerAuth: [] }],
        summary: 'List partner accounts with filters',
        responses: { '200': { description: 'Paginated users' } },
      },
    },
    '/admin/users/{id}/verification': {
      patch: {
        tags: ['Admin'],
        security: [{ bearerAuth: [] }],
        summary: 'Approve or reject a restaurant/NGO verification',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: { '200': { description: 'Updated user' } },
      },
    },
    '/admin/stats': {
      get: {
        tags: ['Admin'],
        security: [{ bearerAuth: [] }],
        summary: 'Platform-wide rescue impact analytics',
        responses: { '200': { description: 'Impact statistics' } },
      },
    },
  },
};
