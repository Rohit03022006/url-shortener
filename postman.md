# URL Shortener API - Postman Collection

## **Collection Setup**

### **Base URL**
```
{{baseUrl}} = http://localhost:3000  (or your deployed URL)
```

### **Environment Variables (Setup in Postman)**
| Variable | Value | Description |
|----------|-------|-------------|
| `baseUrl` | `http://localhost:3000` | API base URL |
| `jwtToken` | (Generated) | JWT token after login |
| `apiKey` | (Generated) | API key for programmatic access |
| `shortCode` | (Generated) | Created short code for testing |

---

## **1. Health Check & Status**

### **GET /health** - Service Status
```http
GET {{baseUrl}}/health
```

**Response (200 OK):**
```json
{
    "status": "healthy",
    "timestamp": "2024-01-06T10:30:00.000Z",
    "version": "1.0.0",
    "database": "connected",
    "cache": "connected"
}
```

---

## **2. URL Shortening (Public)**

### **POST /shorten** - Create Short URL (Public)
```http
POST {{baseUrl}}/shorten
Content-Type: application/json
```

#### **Test Case 1: Basic Shortening**
**Request Body:**
```json
{
    "url": "https://github.com/rohit"
}
```

**Response (201 Created):**
```json
{
    "originalUrl": "https://github.com/rohit",
    "shortUrl": "https://short.ly/abc123",
    "shortCode": "abc123",
    "expiresAt": "2024-02-06T10:30:00.000Z",
    "isNew": true
}
```

#### **Test Case 2: Custom Alias**
**Request Body:**
```json
{
    "url": "https://github.com/rohit",
    "customAlias": "rohit-github",
    "expiresInDays": 7
}
```

**Response (201 Created):**
```json
{
    "originalUrl": "https://github.com/rohit",
    "shortUrl": "https://short.ly/rohit-github",
    "shortCode": "rohit-github",
    "expiresAt": "2024-01-13T10:30:00.000Z",
    "isNew": true
}
```

#### **Test Case 3: Same URL - Returns Existing**
**Request Body:**
```json
{
    "url": "https://github.com/rohit"
}
```

**Response (200 OK):**
```json
{
    "originalUrl": "https://github.com/rohit",
    "shortUrl": "https://short.ly/abc123",
    "shortCode": "abc123",
    "expiresAt": "2024-02-06T10:30:00.000Z",
    "isNew": false
}
```

#### **Test Case 4: Invalid URL**
**Request Body:**
```json
{
    "url": "javascript:alert('xss')"
}
```

**Response (400 Bad Request):**
```json
{
    "error": "URL validation failed: Dangerous protocol detected"
}
```

#### **Test Case 5: Invalid Custom Alias**
**Request Body:**
```json
{
    "url": "https://github.com/rohit",
    "customAlias": "admin"
}
```

**Response (400 Bad Request):**
```json
{
    "error": "Alias already taken"
}
```

#### **Test Case 6: Rate Limit Exceeded**
**Make 10 requests within 1 minute, then:**
**Response (429 Too Many Requests):**
```json
{
    "error": "Too many requests",
    "retryAfter": 60
}
```

---

### **GET /:code** - Redirect to Original URL
```http
GET {{baseUrl}}/{{shortCode}}
```

#### **Test Case 1: Successful Redirect**
**Request:**
```http
GET {{baseUrl}}/abc123
```

**Response (302 Found):**
```
Redirects to: https://github.com/rohit
```

#### **Test Case 2: Non-existent Code**
**Request:**
```http
GET {{baseUrl}}/nonexistent
```

**Response (404 Not Found):**
```json
{
    "error": "Short URL not found"
}
```

#### **Test Case 3: Expired URL**
**Request:**
```http
GET {{baseUrl}}/expired123
```

**Response (410 Gone):**
```json
{
    "error": "This URL has expired"
}
```

#### **Test Case 4: Deactivated URL**
**Request:**
```http
GET {{baseUrl}}/deactivated123
```

**Response (410 Gone):**
```json
{
    "error": "This URL is no longer active"
}
```

---

### **GET /:code/stats** - Get URL Statistics
```http
GET {{baseUrl}}/{{shortCode}}/stats
```

#### **Test Case 1: Basic Stats (Public)**
**Request:**
```http
GET {{baseUrl}}/abc123/stats
```

**Response (200 OK):**
```json
{
    "shortCode": "abc123",
    "totalClicks": 125,
    "isExpired": false
}
```

#### **Test Case 2: With Time Range Parameter**
**Request:**
```http
GET {{baseUrl}}/abc123/stats?range=30d
```

**Response (200 OK):**
```json
{
    "shortCode": "abc123",
    "totalClicks": 125,
    "recentClicks": 85,
    "isExpired": false,
    "dailyStats": [
        {
            "date": "2024-01-01",
            "clicks": 12
        },
        {
            "date": "2024-01-02",
            "clicks": 15
        }
    ]
}
```

---

## **3. User Authentication**

### **POST /api/auth/register** - Register User
```http
POST {{baseUrl}}/api/auth/register
Content-Type: application/json
```

#### **Test Case 1: Successful Registration**
**Request Body:**
```json
{
    "email": "user@example.com",
    "password": "SecurePass123!"
}
```

**Response (201 Created):**
```json
{
    "id": 1,
    "email": "user@example.com",
    "apiKey": "sk_live_abc123def456",
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

#### **Test Case 2: Duplicate Email**
**Request Body:**
```json
{
    "email": "user@example.com",
    "password": "AnotherPass123!"
}
```

**Response (409 Conflict):**
```json
{
    "error": "Email already registered"
}
```

#### **Test Case 3: Invalid Email**
**Request Body:**
```json
{
    "email": "invalid-email",
    "password": "pass123"
}
```

**Response (400 Bad Request):**
```json
{
    "error": "Invalid email format"
}
```

---

### **POST /api/auth/login** - Login User
```http
POST {{baseUrl}}/api/auth/login
Content-Type: application/json
```

#### **Test Case 1: Successful Login**
**Request Body:**
```json
{
    "email": "user@example.com",
    "password": "SecurePass123!"
}
```

**Response (200 OK):**
```json
{
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": {
        "id": 1,
        "email": "user@example.com"
    }
}
```

#### **Test Case 2: Invalid Credentials**
**Request Body:**
```json
{
    "email": "user@example.com",
    "password": "WrongPassword"
}
```

**Response (401 Unauthorized):**
```json
{
    "error": "Invalid credentials"
}
```

---

### **POST /api/auth/api-key** - Generate API Key
```http
POST {{baseUrl}}/api/auth/api-key
Authorization: Bearer {{jwtToken}}
Content-Type: application/json
```

**Request Body:**
```json
{
    "name": "Production API Key"
}
```

**Response (201 Created):**
```json
{
    "apiKey": "sk_live_xyz789abc456",
    "name": "Production API Key",
    "createdAt": "2024-01-06T10:30:00.000Z"
}
```

---

## **4. Authenticated URL Management**

### **GET /api/urls** - List User URLs
```http
GET {{baseUrl}}/api/urls
Authorization: Bearer {{jwtToken}}
```

#### **Test Case 1: Get URLs with Pagination**
**Request:**
```http
GET {{baseUrl}}/api/urls?page=1&limit=10
Authorization: Bearer {{jwtToken}}
```

**Response (200 OK):**
```json
{
    "urls": [
        {
            "id": 1,
            "originalUrl": "https://github.com/rohit",
            "shortCode": "abc123",
            "clickCount": 125,
            "expiresAt": "2024-02-06T10:30:00.000Z",
            "createdAt": "2024-01-06T10:30:00.000Z",
            "isExpired": false
        }
    ],
    "pagination": {
        "page": 1,
        "limit": 10,
        "total": 25,
        "totalPages": 3
    }
}
```

#### **Test Case 2: No Authentication**
**Request:**
```http
GET {{baseUrl}}/api/urls
```

**Response (401 Unauthorized):**
```json
{
    "error": "Authentication required"
}
```

---

### **DELETE /api/urls/:code** - Deactivate URL
```http
DELETE {{baseUrl}}/api/urls/{{shortCode}}
Authorization: Bearer {{jwtToken}}
```

#### **Test Case 1: Successful Deactivation**
**Request:**
```http
DELETE {{baseUrl}}/api/urls/abc123
Authorization: Bearer {{jwtToken}}
```

**Response (200 OK):**
```json
{
    "success": true,
    "message": "URL deactivated"
}
```

#### **Test Case 2: Deactivate Non-existent URL**
**Request:**
```http
DELETE {{baseUrl}}/api/urls/nonexistent
Authorization: Bearer {{jwtToken}}
```

**Response (404 Not Found):**
```json
{
    "error": "URL not found or unauthorized"
}
```

#### **Test Case 3: Deactivate Other User's URL**
**Request:**
```http
DELETE {{baseUrl}}/api/urls/otheruser123
Authorization: Bearer {{jwtToken}}
```

**Response (404 Not Found):**
```json
{
    "error": "URL not found or unauthorized"
}
```

---

### **POST /api/urls/bulk** - Bulk Create URLs
```http
POST {{baseUrl}}/api/urls/bulk
Authorization: Bearer {{jwtToken}}
Content-Type: application/json
```

#### **Test Case 1: Bulk Shorten URLs**
**Request Body:**
```json
{
    "urls": [
        {
            "url": "https://example.com/page1"
        },
        {
            "url": "https://example.com/page2",
            "customAlias": "page2"
        },
        {
            "url": "javascript:alert('xss')"
        }
    ]
}
```

**Response (200 OK):**
```json
{
    "success": 2,
    "failed": 1,
    "results": [
        {
            "originalUrl": "https://example.com/page1",
            "shortUrl": "https://short.ly/def456",
            "shortCode": "def456",
            "success": true
        },
        {
            "originalUrl": "https://example.com/page2",
            "shortUrl": "https://short.ly/page2",
            "shortCode": "page2",
            "success": true
        }
    ],
    "errors": [
        {
            "url": "javascript:alert('xss')",
            "error": "URL validation failed: Dangerous protocol detected",
            "success": false
        }
    ]
}
```

#### **Test Case 2: Exceed Bulk Limit (100 URLs)**
**Response (400 Bad Request):**
```json
{
    "error": "Please provide an array of URLs (max 100)"
}
```

---

## **5. API Key Based Access**

### **POST /api/v1/shorten** - Create URL with API Key
```http
POST {{baseUrl}}/api/v1/shorten
X-API-Key: {{apiKey}}
Content-Type: application/json
```

#### **Test Case 1: API Key Authentication**
**Request Body:**
```json
{
    "url": "https://api.example.com"
}
```

**Response (201 Created):**
```json
{
    "originalUrl": "https://api.example.com",
    "shortUrl": "https://short.ly/api123",
    "shortCode": "api123",
    "expiresAt": "2024-02-06T10:30:00.000Z",
    "isNew": true
}
```

#### **Test Case 2: Invalid API Key**
**Request:**
```http
POST {{baseUrl}}/api/v1/shorten
X-API-Key: invalid-key
```

**Response (401 Unauthorized):**
```json
{
    "error": "Invalid API key"
}
```

#### **Test Case 3: Expired API Key**
**Response (401 Unauthorized):**
```json
{
    "error": "API key has expired"
}
```

---

## **6. Advanced Test Cases**

### **Edge Case 1: Very Long URL**
```json
{
    "url": "https://example.com/very-long-path/" + "a".repeat(2000)
}
```

**Response (400 Bad Request):**
```json
{
    "error": "URL validation failed: URL too long (max 2048 characters)"
}
```

---

### **Edge Case 2: URL with Query Parameters & Fragments**
```json
{
    "url": "https://example.com/search?q=test&page=2#section"
}
```

**Response (201 Created):**
```json
{
    "originalUrl": "https://example.com/search?q=test&page=2#section",
    "shortUrl": "https://short.ly/ghi789",
    "shortCode": "ghi789",
    "isNew": true
}
```

---

### **Edge Case 3: International Domain**
```json
{
    "url": "https://müller.de/über-uns"
}
```

**Response (201 Created):**
```json
{
    "originalUrl": "https://müller.de/über-uns",
    "shortUrl": "https://short.ly/intl123",
    "shortCode": "intl123",
    "isNew": true
}
```

---

### **Edge Case 4: URL with Authentication**
```json
{
    "url": "https://username:password@example.com/secure"
}
```

**Response (201 Created):**
```json
{
    "originalUrl": "https://username:password@example.com/secure",
    "shortUrl": "https://short.ly/auth123",
    "shortCode": "auth123",
    "isNew": true
}
```

---

## **7. Performance & Load Testing**

### **Concurrent Requests Test**
```javascript
// Postman Test Script for Load Testing
pm.test("Response time is acceptable", function () {
    pm.expect(pm.response.responseTime).to.be.below(1000);
});

pm.test("Rate limit headers present", function () {
    pm.response.to.have.header('X-RateLimit-Limit');
    pm.response.to.have.header('X-RateLimit-Remaining');
});
```

---

### **Cache Hit/Miss Testing**
1. **First Request** (Cache Miss):
```http
GET {{baseUrl}}/abc123
```
- Should hit database
- Response time: ~50-100ms

2. **Second Request** (Cache Hit):
```http
GET {{baseUrl}}/abc123
```
- Should hit Redis cache
- Response time: ~5-10ms

---

## **8. Error Handling Tests**

### **Malformed JSON**
```http
POST {{baseUrl}}/shorten
Content-Type: application/json

{ malformed json
```

**Response (400 Bad Request):**
```json
{
    "error": "Invalid JSON"
}
```

---

### **Missing Content-Type**
```http
POST {{baseUrl}}/shorten

{"url": "https://example.com"}
```

**Response (400 Bad Request):**
```json
{
    "error": "Content-Type must be application/json"
}
```

---

### **Database Unavailable**
**Simulate by stopping Neon DB**
**Response (503 Service Unavailable):**
```json
{
    "error": "Service temporarily unavailable",
    "retryAfter": 30
}
```

---

## **9. Security Tests**

### **SQL Injection Attempt**
```json
{
    "url": "https://example.com'; DROP TABLE urls; --"
}
```

**Response (400 Bad Request):**
```json
{
    "error": "URL validation failed: Invalid URL format"
}
```

---

### **XSS Attempt**
```json
{
    "url": "javascript:alert(document.cookie)"
}
```

**Response (400 Bad Request):**
```json
{
    "error": "URL validation failed: Dangerous protocol detected"
}
```

---

### **Open Redirect Attempt**
```json
{
    "url": "https://short.ly//evil.com"
}
```

**Response (201 Created, but redirects internally to validation):**
- URL gets normalized and validated

---

## **10. Collection Variables Setup Script**

```javascript
// Postman Pre-request Script
if (!pm.collectionVariables.get("baseUrl")) {
    pm.collectionVariables.set("baseUrl", "http://localhost:3000");
}

// Generate random test data
pm.collectionVariables.set("randomEmail", `test${Date.now()}@example.com`);
pm.collectionVariables.set("randomCode", `test${Math.random().toString(36).substr(2, 8)}`);
```

---

## **11. Test Automation Scripts**

### **Full Flow Test**
```javascript
// Postman Test - Complete User Flow
pm.test("Complete URL shortening flow", async () => {
    // 1. Register
    const registerRes = await pm.sendRequest({
        url: pm.collectionVariables.get("baseUrl") + '/api/auth/register',
        method: 'POST',
        header: { 'Content-Type': 'application/json' },
        body: {
            mode: 'raw',
            raw: JSON.stringify({
                email: pm.collectionVariables.get("randomEmail"),
                password: "TestPass123!"
            })
        }
    });
    
    pm.expect(registerRes.code).to.equal(201);
    
    // 2. Store token
    const token = registerRes.json().token;
    pm.collectionVariables.set("jwtToken", token);
    
    // 3. Create short URL
    const shortenRes = await pm.sendRequest({
        url: pm.collectionVariables.get("baseUrl") + '/shorten',
        method: 'POST',
        header: { 
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
        },
        body: {
            mode: 'raw',
            raw: JSON.stringify({
                url: "https://example.com/test"
            })
        }
    });
    
    pm.expect(shortenRes.code).to.equal(201);
    
    // 4. Store short code
    const shortCode = shortenRes.json().shortCode;
    pm.collectionVariables.set("shortCode", shortCode);
    
    // 5. Test redirect
    const redirectRes = await pm.sendRequest({
        url: pm.collectionVariables.get("baseUrl") + '/' + shortCode,
        method: 'GET',
        header: { 'Accept': 'application/json' }
    });
    
    pm.expect(redirectRes.code).to.equal(302);
    
    // 6. Get stats
    const statsRes = await pm.sendRequest({
        url: pm.collectionVariables.get("baseUrl") + '/' + shortCode + '/stats',
        method: 'GET',
        header: { 'Authorization': `Bearer ${token}` }
    });
    
    pm.expect(statsRes.code).to.equal(200);
    pm.expect(statsRes.json()).to.have.property('totalClicks');
});
```

---

## **12. Postman Collection JSON**

```json
{
  "info": {
    "name": "URL Shortener API",
    "schema": "https://schema.getpostman.com/json/collection/v2.1.0/collection.json"
  },
  "item": [
    {
      "name": "Health Check",
      "request": {
        "method": "GET",
        "url": "{{baseUrl}}/health"
      }
    },
    {
      "name": "Public Shortening",
      "item": [
        {
          "name": "Create Short URL",
          "request": {
            "method": "POST",
            "header": [
              {
                "key": "Content-Type",
                "value": "application/json"
              }
            ],
            "url": "{{baseUrl}}/shorten",
            "body": {
              "mode": "raw",
              "raw": "{\n  \"url\": \"https://github.com/rohit\"\n}"
            }
          }
        },
        {
          "name": "Redirect to URL",
          "request": {
            "method": "GET",
            "url": "{{baseUrl}}/{{shortCode}}"
          }
        }
      ]
    }
  ]
}
```

---

## **Quick Test Commands (cURL)**

```bash
# Health check
curl -X GET http://localhost:3000/health

# Create short URL
curl -X POST http://localhost:3000/shorten \
  -H "Content-Type: application/json" \
  -d '{"url": "https://example.com"}'

# Redirect
curl -v http://localhost:3000/abc123

# Get stats
curl http://localhost:3000/abc123/stats
```
