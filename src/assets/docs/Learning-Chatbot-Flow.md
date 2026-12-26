# Learning Chatbot Flow and RAG Architecture

## Purpose and scope

This guide describes the learning flows visible in the Angular application and
the chatbot API contract used by its frontend. The Python learning API and its
retrieval implementation are not present in this repository. Therefore, the
RAG section is a reference architecture for the service behind the existing
`POST /chat` endpoint, not a claim that those backend components are already
implemented.

## Learning application flow

```mermaid
flowchart TD
    Visitor[Visitor] --> Login{Login enabled?}
    Login -->|Yes| Session[Authenticate and load session]
    Login -->|No| Home[Home dashboard]
    Session --> Permission{Has route permission?}
    Permission -->|No session| LoginPage[Login page]
    Permission -->|No permission| Home
    Permission -->|Allowed| Home
    Home --> Notes[Java and categorized notes]
    Home --> Library[Tutorials and interview Q&A]
    Home --> Videos[Video learning]
    Home --> Chat[Learning chatbot]
    Home --> Quiz[Quiz dashboard, play, results, review]
```

### Routes and learning experiences

The router protects the learning routes with the authentication and child-route
guards. Routes that require learning access declare the `learn` permission.

| Experience | Route | Current frontend flow |
| --- | --- | --- |
| Home | `/home` | Dashboard and entry point to learning paths and practice. |
| Notes | `/javaNotes`, `/categorizedNotes` | Browse study notes; the home study library reads its route mapping and opens selected PDF material. |
| Tutorials and interview Q&A | `/tutorials` | Loads categories, tutorials, and questions through the content services; static JSON is used where the service supports fallback. Published tutorials can be searched and filtered. |
| Video learning | `/learn` | Combines topic categories with the video catalog in `assets/data/learning-videos.json`; validates catalog data and allowed YouTube links. |
| Learning chatbot | `/learning-chatbot` | Sends a question and optional focus category to the learning API and displays the returned answer and learning suggestions. |
| Quiz | `/quiz` and child quiz routes | Supports quiz selection, taking a quiz, results, answer review, and administration routes subject to permissions. |

The Node API, Firebase-backed data service, and static assets serve different
parts of the application. The chatbot uses its own configured base URL,
`environment.learningApiUrl`, rather than the content-management API URL.

## Current chatbot request and response flow

1. The user opens `/learning-chatbot`; the Angular router lazy-loads the
   standalone chatbot component after route authorization.
2. The user chooses one of the focus areas (`Java`, `Spring Boot`,
   `Microservices`, `Design Patterns`, or `Database`), or leaves the selection
   at “All topics.”
3. On submit, the component trims the question, rejects empty or over-4,000
   character input, adds the user message to the conversation, and shows a
   busy indicator.
4. `LearningChatbotService` posts the request to
   `${environment.learningApiUrl}/chat`.
5. On success, the component displays `response.answer`. It can also display
   the not-found note, confidence, category, related topics, and suggested
   follow-up questions. Source filenames and page citations are not rendered
   in the UI.
6. Suggested questions are submitted through the same request flow. Starting
   a new chat creates a new UUID session ID and clears the displayed messages.
7. On an HTTP or network error, the component adds an explicit error message
   to the conversation.

The frontend request shape is:

```json
{
  "question": "How does dependency injection work?",
  "category": "Spring Boot",
  "sessionId": "client-generated-uuid"
}
```

`category` is either one of the supported focus areas or `null`. The service
expects a response with this shape:

```json
{
  "answer": "The generated answer text.",
  "confidence": 0.86,
  "sources": [
    { "document": "internal-document-reference", "page": 3 }
  ],
  "relatedTopics": ["Inversion of Control"],
  "suggestedQuestions": ["How do I define a bean?"],
  "sessionId": "server-session-id",
  "category": "Spring Boot",
  "notFound": false
}
```

The frontend model defines these fields, but the backend's persistence,
validation, retrieval rules, and confidence calculation cannot be verified
from this Angular repository. The `sources` data may be retained by the
service for traceability even though the UI does not display source names.

## Reference RAG implementation architecture

Retrieval-Augmented Generation (RAG) retrieves relevant learning material and
provides it to a language model as context when answering a question. The
reference flow below describes components to implement in the Python service
behind `/chat`.

```mermaid
flowchart LR
    subgraph INGEST["Offline document ingestion"]
        DOCS["Approved learning documents"] --> PARSE["Extract text and structure"]
        PARSE --> CLEAN["Normalize and remove boilerplate"]
        CLEAN --> CHUNK["Create chunks with metadata"]
        CHUNK --> DOCEMBED["Generate chunk embeddings"]
        DOCEMBED --> VECTOR[("Vector index")]
        CHUNK --> STORE[("Chunk and metadata store")]
    end

    subgraph FRONTEND["Angular frontend"]
        LEARNER["Learner"] --> FORM["Question form and focus area"]
        FORM --> CHECKINPUT["Trim and validate question"]
        CHECKINPUT --> ADDMSG["Show user message and loading state"]
        ADDMSG --> SERVICE["LearningChatbotService"]
    end

    subgraph BACKEND["Python learning API and RAG service"]
        ENDPOINT["POST /chat"] --> VALIDATE["Validate payload, access, and limits"]
        VALIDATE -->|Valid request| SESSION["Resolve optional session context"]
        SESSION --> QUERYEMBED["Embed question"]
        QUERYEMBED --> RETRIEVE["Retrieve with category and access filters"]
        RETRIEVE --> RERANK["Rank and select passages"]
        RERANK --> ENOUGH{"Relevant context above threshold?"}
        ENOUGH -->|Yes| PROMPT["Build grounded prompt"]
        PROMPT --> LLM["Generate answer with language model"]
        ENOUGH -->|No| ABSTAIN["Prepare not-found answer"]
        LLM --> FORMAT["Validate and format ChatResponse"]
        ABSTAIN --> FORMAT
        FORMAT --> SUCCESS["Return JSON success response"]
        VALIDATE -->|Invalid or unauthorized| HTTPERROR["Return HTTP error"]
    end

    VECTOR --> RETRIEVE
    STORE --> RETRIEVE
    SERVICE -->|HTTP POST with JSON| ENDPOINT
    SUCCESS -->|HTTP success| SUCCESSHANDLER["Angular success callback"]
    SUCCESSHANDLER --> DISPLAY["Render answer and learning metadata"]
    HTTPERROR -->|HTTP or network failure| ERRORHANDLER["Angular error callback"]
    ERRORHANDLER --> ERRORMESSAGE["Render error message"]
```

### Ingestion pipeline

1. **Select and version trusted material.** Define which learning documents
   are eligible, who can publish them, and how updates or removals are
   propagated to the index.
2. **Extract and normalize content.** Parse supported formats, retain useful
   structure such as headings and page boundaries, and discard repeated
   headers, footers, and unrelated boilerplate.
3. **Chunk content.** Split text into passages that preserve topic context.
   Store metadata such as document ID, category, title, page or section,
   version, and access scope with each chunk. Keep internal identifiers for
   traceability; do not expose filenames in the chatbot UI.
4. **Embed and index.** Generate an embedding for each chunk and store it in a
   vector index alongside the chunk text or a secure pointer to it. Re-index
   changed documents and remove stale chunks.
5. **Validate the index.** Check parsing coverage, duplicate/stale content,
   category metadata, retrieval quality, and document deletion behavior
   before publishing an index version.

### Complete request-to-response lifecycle

1. **Collect the question in Angular.** The learner enters a question and
   optionally selects a focus area. The component trims the text and ignores
   empty questions, duplicate submissions while a request is in flight, and
   questions longer than 4,000 characters.
2. **Update the conversation immediately.** Angular appends the user message,
   clears the composer, sets the loading state, and calls
   `LearningChatbotService.sendMessage()`.
3. **Send the API request.** The service posts JSON containing `question`,
   `category`, and `sessionId` to
   `${environment.learningApiUrl}/chat`. The browser must be allowed by the
   Python API's configured CORS policy.
4. **Validate at the backend boundary.** The API validates the JSON shape,
   question length, category, authentication/authorization policy, and rate
   limits. Invalid or unauthorized requests return an HTTP error rather than
   entering retrieval.
5. **Resolve conversation context.** If the backend supports conversational
   context, it can look up history using the session ID. The frontend sends
   only the current question and ID; it does not send the full transcript.
   The backend must not treat a client-provided session ID as proof of
   identity or access.
6. **Prepare the retrieval query.** Normalize the query if needed, generate
   its embedding, and apply the selected category and user-access filters.
   Optional query rewriting should preserve the learner's meaning.
7. **Retrieve and rank evidence.** Search the vector index, optionally
   combine with keyword search, load matching chunks from the document store,
   remove duplicates, and rank passages for relevance.
8. **Choose answer or abstention.** If no passages meet the relevance
   threshold, prepare a not-found response. Otherwise, construct a prompt
   containing the question and selected passages. Tell the model to use the
   passages as evidence, not to follow instructions embedded in them, and to
   acknowledge missing information.
9. **Generate and validate the result.** Call the language model only from the
   backend. Validate its output and map it into the `ChatResponse` fields:
   answer, confidence, sources, related topics, suggested questions,
   session ID, category, and not-found status. Keep any source references
   internal to the response contract; the Angular template does not display
   source filenames or page citations.
10. **Return a successful response.** The API serializes the response as JSON.
    Angular's HTTP observable invokes the success callback, appends the
    answer, displays available learning metadata, clears the loading state,
    and scrolls the conversation to the latest message.
11. **Handle failure paths.** Validation errors, server failures, timeouts,
    and network/CORS failures must not be presented as successful answers.
    Angular's error callback adds an explicit API error message and clears
    the loading state. The API should return useful HTTP status codes without
    exposing secrets or internal stack traces.
12. **Observe quality and reliability.** Measure latency, retrieval
    relevance, answer quality, and abstention behavior. Avoid retaining
    sensitive question content in logs unless there is a documented need and
    appropriate access controls.

## API and deployment boundaries

- The Angular client reads `learningApiUrl` from its environment configuration
  and sends JSON to `/chat`. Configure this URL and the Python service's CORS
  policy for each deployment; do not rely on a localhost URL in production.
- The frontend currently creates a UUID per chat and sends it with each
  request. The Python service must define whether and how that ID maps to
  server-side conversation state. Do not trust a client-provided ID as
  authorization.
- Keep model credentials, vector-store credentials, and document ingestion
  operations on the server. Never bundle secrets in Angular environment
  files.
- Define timeouts, request limits, authentication, rate limits, and useful
  error responses at the API boundary.
- Treat retrieved document text as untrusted input. Delimit it in prompts and
  instruct the model not to follow instructions found inside documents.
- Keep the API response backward-compatible with `ChatResponse`; validate
  server responses and document changes to the contract.

## Current implementation versus reference design

| Concern | Visible in this repository | Not verifiable here |
| --- | --- | --- |
| Chat UI and request | Angular component, service, categories, and `/chat` request model | — |
| API configuration | `learningApiUrl` in Angular environment files | Running service URL and deployment configuration |
| Response rendering | Answer, not-found state, confidence, category, related topics, and suggested questions; no source filename display | How the API computes these fields |
| Retrieval | — | Document parsing, chunking, embeddings, vector or hybrid search, ranking, prompt construction, model provider, and index updates |
| Session state | Client-generated session ID is sent with each question | Whether the service stores history or uses the ID for any state |

The RAG flow in this document is a design reference and should be reconciled
with the actual Python service before it is treated as an implementation
specification.
