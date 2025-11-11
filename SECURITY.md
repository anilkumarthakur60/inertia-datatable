# Security Policy

Please report vulnerabilities privately through GitHub's "Report a vulnerability" (private security advisory) on this repository. Do not open a public issue for security problems.

Include affected versions, a minimal reproduction and the impact. You will receive an acknowledgement, and fixes are released as patch versions with an advisory.

The package treats all request state as untrusted; reports about identifiers, operators or values reaching SQL, or about serialization exposing hidden attributes, are in scope. Authentication, authorization and tenant scoping of the base query are the consuming application's responsibility.
