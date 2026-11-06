I want to refactor the ai chat to minimize the dual llm pattern effect on the functionality.

1. The main model leads the conversation with the user and, like now, doesn't have access to the conversation memory, meaning doesn't have access to the data created by other users. It operates only with the handles.
2. I want to keep the tools simple as they were before the dual llm was introduced:
    - The tools perform some actions and get results.
    - Like now, the tool splits the result in 2 parts - one part contains the data handles and is returned the main model, the other part, that has the matches between the handles and the real ids and the real data from the database, goes to the conversation memory and to the user, just like it does now.
    - Unlike now, the tools don't have access to the quarantined model and never call it.
3. There is single tool that can call the quarantined model and it is this tool's single task. It gets input (e.g. a question) and necessary data handles from the main model. Like other tools, it has access to the conversation memory and can provide the quarantined model with the full context. The quarantined model doesn't have access to any tools, just like now. Like with other tools, its result is split in 2 parts and only the handles go back to the main model.

This way the main model keeps control over the conversation and decides when the user's request is fulfilled instead of outsourcing this task to the tools. And it stays immune to any prompt injection.