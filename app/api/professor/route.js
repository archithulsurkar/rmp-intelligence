import { searchProfessors, getProfessorDetails, searchSchool } from '../../../lib/rmp'
import { supabase } from '../../../lib/supabase'

export async function GET(request) {
  const { searchParams } = new URL(request.url)
  const name = searchParams.get('name')
  const school = searchParams.get('school')

  if (!name || !school) {
    return Response.json({ error: 'Missing name or school parameter' }, { status: 400 })
  }

  try {
    // Step 1: Find school
    console.log(`Searching for school: "${school}"`)
    const schools = await searchSchool(school)

    if (!schools || schools.length === 0) {
      return Response.json({
        error: 'School not found',
        searched_for: school,
        tip: 'Try: csumb, ucla, mit, ucsd, sjsu, nyu, usc, asu, uw, ucb, ucsb, ucsc, uci'
      }, { status: 404 })
    }

    const schoolId = schools[0].id
    const schoolName = schools[0].name
    console.log(`Using school: "${schoolName}" (id: ${schoolId})`)

    // Step 2: Search professors
    console.log(`Searching for professor: "${name}"`)
    const professors = await searchProfessors(name, schoolId)

    if (!professors || professors.length === 0) {
      return Response.json({
        error: 'Professor not found',
        school_found: schoolName,
        tip: 'School was found — check professor name spelling'
      }, { status: 404 })
    }

    // Step 3: Get full details
    const professor = professors[0]
    console.log(`Getting details for: ${professor.firstName} ${professor.lastName}`)
    const details = await getProfessorDetails(professor.id)

    if (!details) {
      return Response.json({ error: 'Could not fetch professor details' }, { status: 500 })
    }

    // Step 4: Save to Supabase — use lowercase column names to match Postgres
    const { error: upsertError } = await supabase
      .from('professors')
      .upsert({
        rmp_id: details.id,
        name: `${details.firstName} ${details.lastName}`,
        department: details.department,
        university: schoolName,
        avgrating: details.avgRating,
        avgdifficulty: details.avgDifficulty,
        wouldtakeagainpercent: details.wouldTakeAgainPercent,
        numratings: details.numRatings,
        updated_at: new Date().toISOString(),
      }, { onConflict: 'rmp_id' })

    if (upsertError) console.error('Supabase upsert error:', upsertError)
    else console.log('✅ Saved to Supabase successfully')

    // Step 5: Return clean response
    const reviews = details.ratings?.edges?.map(e => e.node) || []

    return Response.json({
      professor: {
        id: details.id,
        name: `${details.firstName} ${details.lastName}`,
        department: details.department,
        school: schoolName,
        avgRating: details.avgRating,
        avgDifficulty: details.avgDifficulty,
        wouldTakeAgainPercent: details.wouldTakeAgainPercent,
        numRatings: details.numRatings,
      },
      reviews: reviews.map(r => ({
        id: r.id,
        date: r.date,
        course: r.class,
        comment: r.comment,
        quality: r.qualityRating,
        difficulty: r.difficultyRatingRounded,
        wouldTakeAgain: r.wouldTakeAgain,
        thumbsUp: r.thumbsUpTotal,
        thumbsDown: r.thumbsDownTotal,
      })),
    })

  } catch (err) {
    console.error('API error:', err.message)
    return Response.json({
      error: 'Something went wrong',
      detail: err.message
    }, { status: 500 })
  }
}
