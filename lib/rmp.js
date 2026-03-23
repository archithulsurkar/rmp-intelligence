// RateMyProfessor GraphQL API Wrapper
// School IDs are Base64 encoded versions of "School-{numericId}"

const RMP_GRAPHQL_URL = 'https://www.ratemyprofessors.com/graphql'

const getHeaders = () => ({
  'Content-Type': 'application/json',
  'Authorization': 'Basic dGVzdDp0ZXN0',
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Referer': 'https://www.ratemyprofessors.com/',
  'Origin': 'https://www.ratemyprofessors.com',
  'Accept': 'application/json',
  'Accept-Language': 'en-US,en;q=0.9',
  'Cookie': 'ccpa-notice-viewed-02=true',
})

// RMP school IDs: Base64 encode "School-{numericId}" to get the GraphQL ID
// Numeric IDs are visible in RMP URLs: ratemyprofessors.com/school/168
function encodeSchoolId(numericId) {
  return Buffer.from(`School-${numericId}`).toString('base64')
}

const KNOWN_SCHOOLS = {
  'csumb': { id: encodeSchoolId(168), name: 'California State University Monterey Bay' },
  'california state university monterey bay': { id: encodeSchoolId(168), name: 'California State University Monterey Bay' },
  'csu monterey bay': { id: encodeSchoolId(168), name: 'California State University Monterey Bay' },
  'monterey bay': { id: encodeSchoolId(168), name: 'California State University Monterey Bay' },
  'mit': { id: encodeSchoolId(580), name: 'Massachusetts Institute of Technology' },
  'ucla': { id: encodeSchoolId(1075), name: 'University of California Los Angeles' },
  'ucsd': { id: encodeSchoolId(1079), name: 'University of California San Diego' },
  'ucsb': { id: encodeSchoolId(1077), name: 'University of California Santa Barbara' },
  'ucsc': { id: encodeSchoolId(1078), name: 'University of California Santa Cruz' },
  'ucb': { id: encodeSchoolId(1072), name: 'University of California Berkeley' },
  'berkeley': { id: encodeSchoolId(1072), name: 'University of California Berkeley' },
  'uci': { id: encodeSchoolId(1074), name: 'University of California Irvine' },
  'sjsu': { id: encodeSchoolId(1081), name: 'San Jose State University' },
  'san jose state': { id: encodeSchoolId(1081), name: 'San Jose State University' },
  'sfsu': { id: encodeSchoolId(1082), name: 'San Francisco State University' },
  'nyu': { id: encodeSchoolId(675), name: 'New York University' },
  'usc': { id: encodeSchoolId(1071), name: 'University of Southern California' },
  'asu': { id: encodeSchoolId(1040), name: 'Arizona State University' },
  'uw': { id: encodeSchoolId(1530), name: 'University of Washington' },
}

function resolveSchool(input) {
  const lower = input.toLowerCase().trim()
  return KNOWN_SCHOOLS[lower] || null
}

async function gqlFetch(query, variables = {}) {
  const res = await fetch(RMP_GRAPHQL_URL, {
    method: 'POST',
    headers: getHeaders(),
    body: JSON.stringify({ query, variables }),
    cache: 'no-store',
  })

  if (!res.ok) {
    const text = await res.text()
    throw new Error(`RMP returned ${res.status}: ${text.slice(0, 300)}`)
  }

  const json = await res.json()

  if (json.errors) {
    throw new Error(`RMP GraphQL error: ${JSON.stringify(json.errors)}`)
  }

  return json
}

// Search for a school — returns mock object with correct Base64 ID
export async function searchSchool(schoolName) {
  const school = resolveSchool(schoolName)
  if (!school) return []
  return [{ id: school.id, name: school.name }]
}

// Search professors using correct RMP GraphQL input structure
export async function searchProfessors(professorName, schoolId) {
  const query = `
    query NewSearchTeachersQuery($text: String!, $schoolID: ID!) {
      newSearch {
        teachers(query: { text: $text, schoolID: $schoolID }) {
          edges {
            node {
              id
              firstName
              lastName
              department
              avgRating
              avgDifficulty
              wouldTakeAgainPercent
              numRatings
              school {
                id
                name
              }
            }
          }
        }
      }
    }
  `

  const data = await gqlFetch(query, { text: professorName, schoolID: schoolId })
  const teachers = data?.data?.newSearch?.teachers
  if (!teachers) return []
  return teachers.edges.map(e => e.node)
}

// Get full professor details + reviews
export async function getProfessorDetails(professorId) {
  const query = `
    query TeacherRatingsPageQuery($id: ID!) {
      node(id: $id) {
        ... on Teacher {
          id
          firstName
          lastName
          department
          avgRating
          avgDifficulty
          wouldTakeAgainPercent
          numRatings
          school {
            id
            name
          }
          ratings(first: 20) {
            edges {
              node {
                id
                date
                class
                comment
                qualityRating
                difficultyRatingRounded
                wouldTakeAgain
                thumbsUpTotal
                thumbsDownTotal
              }
            }
          }
        }
      }
    }
  `

  const data = await gqlFetch(query, { id: professorId })
  return data?.data?.node || null
}
