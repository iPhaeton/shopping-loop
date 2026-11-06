I want to introduce the dual llm and CaMaL pattern with as little as possible effect on the functionality. The goal is to have a set of general tools that implement the functionality, instead of trying to predic every possible user action with a set of specialized tools.

1. The main model leads the conversation with the user and doesn't have access to the conversation memory, meaning doesn't have access to the data created by other users. It operates only with the handles.
2. I want to keep the tools simple, as they are now:
    - The tools perform some actions and get results.
    - The tool splits the result in 2 parts - one part contains the data handles and is returned the main model, the other part, that has the matches between the handles and the real ids and the real data from the database, goes to the conversation memory and to the user as a card.
    - The tools usuallt don't have access to the quarantined model and never call it. However, a tool may have access to the quarantined model if it is benefitial in terms of toekn usage and number of model calls, e.g. name checking
3. There is single tool that can call the quarantined model and it is this tool's single task. It gets input (e.g. a question) and necessary data handles from the main model. Like other tools, it has access to the conversation memory and can provide the quarantined model with the full context. The quarantined model doesn't have access to any tools, just like now. Like with other tools, its result is split in 2 parts and only the handles go back to the main model.
4. The quarantined model's output handles should be marked. If the quarantined model's output is handed to a write tool, the user should be asked to confirm the action in the following cases:
    - Deleting items
    - Deleting lists
    - Adding users to lists
    - Removing users from lists
    - Moving items to other lists, making them available to new users

This way the main model keeps control over the conversation and decides when the user's request is fulfilled instead of outsourcing this task to the tools. And it stays immune to any prompt injection.